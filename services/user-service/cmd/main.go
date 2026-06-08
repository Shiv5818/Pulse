package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	jwtlib "github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	amqp "github.com/rabbitmq/amqp091-go"
	"github.com/redis/go-redis/v9"
)

type Profile struct {
	ID            uuid.UUID `json:"id"`
	AuthUserID    uuid.UUID `json:"auth_user_id"`
	FirstName     string    `json:"first_name"`
	LastName      string    `json:"last_name"`
	AvatarURL     *string   `json:"avatar_url"`
	DateOfBirth   *string   `json:"date_of_birth"`
	BiologicalSex *string   `json:"biological_sex"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

type BodyMeasurement struct {
	ID         uuid.UUID `json:"id"`
	UserID     uuid.UUID `json:"user_id"`
	HeightCm   *float64  `json:"height_cm"`
	WeightKg   *float64  `json:"weight_kg"`
	BMI        *float64  `json:"bmi"`
	BodyFatPct *float64  `json:"body_fat_pct"`
	RecordedAt time.Time `json:"recorded_at"`
}

type Onboarding struct {
	ID            uuid.UUID `json:"id"`
	UserID        uuid.UUID `json:"user_id"`
	BodyType      *string   `json:"body_type"`
	ActivityLevel *string   `json:"activity_level"`
	Conditions    []string  `json:"conditions"`
	Medications   []string  `json:"medications"`
	SleepGoalHrs  float64   `json:"sleep_goal_hrs"`
	WaterGoalMl   int       `json:"water_goal_ml"`
	Goals         []string  `json:"goals"`
	Completed     bool      `json:"completed"`
}

type CreateProfileRequest struct {
	AuthUserID    string  `json:"auth_user_id" binding:"required"`
	FirstName     string  `json:"first_name" binding:"required"`
	LastName      string  `json:"last_name" binding:"required"`
	DateOfBirth   *string `json:"date_of_birth"`
	BiologicalSex *string `json:"biological_sex"`
}

type UpdateProfileRequest struct {
	FirstName     *string `json:"first_name"`
	LastName      *string `json:"last_name"`
	AvatarURL     *string `json:"avatar_url"`
	DateOfBirth   *string `json:"date_of_birth"`
	BiologicalSex *string `json:"biological_sex"`
}

type SaveMeasurementRequest struct {
	HeightCm   *float64 `json:"height_cm"`
	WeightKg   *float64 `json:"weight_kg"`
	BodyFatPct *float64 `json:"body_fat_pct"`
}

type SaveOnboardingRequest struct {
	BodyType      *string  `json:"body_type"`
	ActivityLevel *string  `json:"activity_level"`
	Conditions    []string `json:"conditions"`
	Medications   []string `json:"medications"`
	SleepGoalHrs  float64  `json:"sleep_goal_hrs"`
	WaterGoalMl   int      `json:"water_goal_ml"`
	Goals         []string `json:"goals"`
}

type JWTClaims struct {
	UserID    string `json:"user_id"`
	Email     string `json:"email"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	jwtlib.RegisteredClaims
}

func authMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.GetHeader("Authorization")
		if !strings.HasPrefix(header, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing token"})
			return
		}
		tokenStr := header[7:]
		claims := &JWTClaims{}
		_, err := jwtlib.ParseWithClaims(tokenStr, claims, func(t *jwtlib.Token) (interface{}, error) {
			return []byte(os.Getenv("JWT_SECRET")), nil
		})
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid token"})
			return
		}
		c.Set("user_id", claims.UserID)
		c.Set("email", claims.Email)
		c.Next()
	}
}

type Server struct {
	db  *pgxpool.Pool
	rdb *redis.Client
	mq  *amqp.Connection
}

func (s *Server) getOrCreateProfile(c *gin.Context) {
	authUserID := c.Param("auth_user_id")
	ctx := c.Request.Context()
	var p Profile
	err := s.db.QueryRow(ctx, `
		SELECT id, auth_user_id, first_name, last_name, avatar_url, date_of_birth::text, biological_sex, created_at, updated_at
		FROM profiles WHERE auth_user_id = $1
	`, authUserID).Scan(
		&p.ID, &p.AuthUserID, &p.FirstName, &p.LastName, &p.AvatarURL,
		&p.DateOfBirth, &p.BiologicalSex, &p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "profile not found"})
		return
	}
	c.JSON(http.StatusOK, p)
}

func (s *Server) createProfile(c *gin.Context) {
	var req CreateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx := c.Request.Context()
	var p Profile
	err := s.db.QueryRow(ctx, `
		INSERT INTO profiles (auth_user_id, first_name, last_name, date_of_birth, biological_sex)
		VALUES ($1, $2, $3, $4::date, $5)
		ON CONFLICT (auth_user_id) DO UPDATE
		  SET first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name
		RETURNING id, auth_user_id, first_name, last_name, created_at, updated_at
	`, req.AuthUserID, req.FirstName, req.LastName, req.DateOfBirth, req.BiologicalSex,
	).Scan(&p.ID, &p.AuthUserID, &p.FirstName, &p.LastName, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	s.publishEvent("user.profile.created", map[string]interface{}{
		"auth_user_id": req.AuthUserID,
		"first_name":   req.FirstName,
		"last_name":    req.LastName,
	})
	c.JSON(http.StatusCreated, p)
}

func (s *Server) updateProfile(c *gin.Context) {
	authUserID := c.GetString("user_id")
	var req UpdateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx := c.Request.Context()
	_, err := s.db.Exec(ctx, `
		UPDATE profiles SET
			first_name     = COALESCE($2, first_name),
			last_name      = COALESCE($3, last_name),
			avatar_url     = COALESCE($4, avatar_url),
			date_of_birth  = COALESCE($5::date, date_of_birth),
			biological_sex = COALESCE($6, biological_sex)
		WHERE auth_user_id = $1
	`, authUserID, req.FirstName, req.LastName, req.AvatarURL, req.DateOfBirth, req.BiologicalSex)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "profile updated"})
}

func (s *Server) saveMeasurement(c *gin.Context) {
	authUserID := c.GetString("user_id")
	var req SaveMeasurementRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx := c.Request.Context()
	var profileID uuid.UUID
	err := s.db.QueryRow(ctx, `SELECT id FROM profiles WHERE auth_user_id = $1`, authUserID).Scan(&profileID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "profile not found"})
		return
	}
	var m BodyMeasurement
	err = s.db.QueryRow(ctx, `
		INSERT INTO body_measurements (user_id, height_cm, weight_kg, body_fat_pct)
		VALUES ($1, $2, $3, $4)
		RETURNING id, user_id, height_cm, weight_kg, body_fat_pct, recorded_at
	`, profileID, req.HeightCm, req.WeightKg, req.BodyFatPct).Scan(
		&m.ID, &m.UserID, &m.HeightCm, &m.WeightKg, &m.BodyFatPct, &m.RecordedAt,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	// Calculate BMI manually
	if m.HeightCm != nil && m.WeightKg != nil && *m.HeightCm > 0 {
		bmi := *m.WeightKg / ((*m.HeightCm / 100) * (*m.HeightCm / 100))
		bmiRounded := float64(int(bmi*10)) / 10
		m.BMI = &bmiRounded
	}
	c.JSON(http.StatusCreated, m)
}

func (s *Server) getMeasurements(c *gin.Context) {
	authUserID := c.GetString("user_id")
	ctx := c.Request.Context()
	rows, err := s.db.Query(ctx, `
		SELECT bm.id, bm.user_id, bm.height_cm, bm.weight_kg, bm.body_fat_pct, bm.recorded_at
		FROM body_measurements bm
		JOIN profiles p ON p.id = bm.user_id
		WHERE p.auth_user_id = $1
		ORDER BY bm.recorded_at DESC
		LIMIT 30
	`, authUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	defer rows.Close()
	var measurements []BodyMeasurement
	for rows.Next() {
		var m BodyMeasurement
		rows.Scan(&m.ID, &m.UserID, &m.HeightCm, &m.WeightKg, &m.BodyFatPct, &m.RecordedAt)
		// Calculate BMI manually
		if m.HeightCm != nil && m.WeightKg != nil && *m.HeightCm > 0 {
			bmi := *m.WeightKg / ((*m.HeightCm / 100) * (*m.HeightCm / 100))
			bmiRounded := float64(int(bmi*10)) / 10
			m.BMI = &bmiRounded
		}
		measurements = append(measurements, m)
	}
	c.JSON(http.StatusOK, measurements)
}

func (s *Server) saveOnboarding(c *gin.Context) {
	authUserID := c.GetString("user_id")
	var req SaveOnboardingRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx := c.Request.Context()
	var profileID uuid.UUID
	err := s.db.QueryRow(ctx, `SELECT id FROM profiles WHERE auth_user_id = $1`, authUserID).Scan(&profileID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "profile not found"})
		return
	}
	_, err = s.db.Exec(ctx, `
		INSERT INTO onboarding (user_id, body_type, activity_level, conditions, medications, sleep_goal_hrs, water_goal_ml, goals, completed, completed_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, NOW())
		ON CONFLICT (user_id) DO UPDATE SET
			body_type      = EXCLUDED.body_type,
			activity_level = EXCLUDED.activity_level,
			conditions     = EXCLUDED.conditions,
			medications    = EXCLUDED.medications,
			sleep_goal_hrs = EXCLUDED.sleep_goal_hrs,
			water_goal_ml  = EXCLUDED.water_goal_ml,
			goals          = EXCLUDED.goals,
			completed      = TRUE,
			completed_at   = NOW()
	`, profileID, req.BodyType, req.ActivityLevel, req.Conditions, req.Medications,
		req.SleepGoalHrs, req.WaterGoalMl, req.Goals)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	s.publishEvent("user.onboarding.completed", map[string]interface{}{
		"auth_user_id": authUserID,
		"goals":        req.Goals,
	})
	c.JSON(http.StatusOK, gin.H{"message": "onboarding saved"})
}

func (s *Server) getOnboarding(c *gin.Context) {
	authUserID := c.GetString("user_id")
	ctx := c.Request.Context()
	var o Onboarding
	err := s.db.QueryRow(ctx, `
		SELECT ob.id, ob.user_id, ob.body_type, ob.activity_level, ob.conditions, ob.medications,
		       ob.sleep_goal_hrs, ob.water_goal_ml, ob.goals, ob.completed
		FROM onboarding ob
		JOIN profiles p ON p.id = ob.user_id
		WHERE p.auth_user_id = $1
	`, authUserID).Scan(
		&o.ID, &o.UserID, &o.BodyType, &o.ActivityLevel, &o.Conditions,
		&o.Medications, &o.SleepGoalHrs, &o.WaterGoalMl, &o.Goals, &o.Completed,
	)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"completed": false})
		return
	}
	c.JSON(http.StatusOK, o)
}

func (s *Server) publishEvent(eventType string, payload interface{}) {
	if s.mq == nil {
		return
	}
	ch, err := s.mq.Channel()
	if err != nil {
		return
	}
	defer ch.Close()
	body, _ := json.Marshal(map[string]interface{}{
		"type":    eventType,
		"payload": payload,
	})
	_ = ch.Publish("pulse.events", eventType, false, false, amqp.Publishing{
		ContentType: "application/json",
		Body:        body,
	})
}

func main() {
	_ = godotenv.Load()
	ctx := context.Background()
	db, err := pgxpool.New(ctx, os.Getenv("DB_URL"))
	if err != nil {
		log.Fatalf("db connect: %v", err)
	}
	defer db.Close()
	opt, _ := redis.ParseURL(os.Getenv("REDIS_URL"))
	rdb := redis.NewClient(opt)
	mqConn, mqErr := amqp.Dial(os.Getenv("RABBITMQ_URL"))
	if mqErr != nil {
		log.Printf("⚠️  RabbitMQ unavailable: %v", mqErr)
	}
	srv := &Server{db: db, rdb: rdb, mq: mqConn}
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())
	r.GET("/health", func(c *gin.Context) { c.JSON(200, gin.H{"status": "ok", "service": "user"}) })
	internal := r.Group("/internal/profiles")
	{
		internal.POST("", srv.createProfile)
		internal.GET("/:auth_user_id", srv.getOrCreateProfile)
	}
	api := r.Group("/api/v1", authMiddleware())
	{
		api.GET("/profile",       srv.getOnboarding)
		api.PUT("/profile",       srv.updateProfile)
		api.GET("/measurements",  srv.getMeasurements)
		api.POST("/measurements", srv.saveMeasurement)
		api.GET("/onboarding",    srv.getOnboarding)
		api.POST("/onboarding",   srv.saveOnboarding)
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8002"
	}
	log.Printf("🚀  User service on :%s", port)
	log.Fatal(r.Run(fmt.Sprintf(":%s", port)))
}
