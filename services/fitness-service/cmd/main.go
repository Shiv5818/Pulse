package main

import (
	"context"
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
)

// ─── Models ─────────────────────────────────

type WorkoutSession struct {
	ID           uuid.UUID  `json:"id"`
	UserID       uuid.UUID  `json:"user_id"`
	Name         *string    `json:"name"`
	Status       string     `json:"status"`
	StartedAt    time.Time  `json:"started_at"`
	CompletedAt  *time.Time `json:"completed_at"`
	DurationMin  *int       `json:"duration_min"`
	CaloriesBurned *int     `json:"calories_burned"`
	Notes        *string    `json:"notes"`
}

type WeightLog struct {
	ID         uuid.UUID `json:"id"`
	UserID     uuid.UUID `json:"user_id"`
	WeightKg   float64   `json:"weight_kg"`
	RecordedAt time.Time `json:"recorded_at"`
}

type FitnessGoal struct {
	ID           uuid.UUID  `json:"id"`
	UserID       uuid.UUID  `json:"user_id"`
	Type         string     `json:"type"`
	Title        string     `json:"title"`
	TargetValue  *float64   `json:"target_value"`
	CurrentValue float64    `json:"current_value"`
	Unit         *string    `json:"unit"`
	TargetDate   *string    `json:"target_date"`
	IsCompleted  bool       `json:"is_completed"`
	CreatedAt    time.Time  `json:"created_at"`
}

type Exercise struct {
	ID             uuid.UUID `json:"id"`
	Name           string    `json:"name"`
	Category       string    `json:"category"`
	MuscleGroups   []string  `json:"muscle_groups"`
	Equipment      []string  `json:"equipment"`
	Difficulty     *string   `json:"difficulty"`
	Instructions   *string   `json:"instructions"`
	YoutubeVideoID *string   `json:"youtube_video_id"`
	CaloriesPerMin *float64  `json:"calories_per_min"`
}

type StepLog struct {
	ID     uuid.UUID `json:"id"`
	UserID uuid.UUID `json:"user_id"`
	Steps  int       `json:"steps"`
	Date   string    `json:"date"`
	Source string    `json:"source"`
}

type LogSessionRequest struct {
	Name           *string `json:"name"`
	DurationMin    *int    `json:"duration_min"`
	CaloriesBurned *int    `json:"calories_burned"`
	Notes          *string `json:"notes"`
}

type LogWeightRequest struct {
	WeightKg float64 `json:"weight_kg" binding:"required,gt=0"`
}

type CreateGoalRequest struct {
	Type        string   `json:"type" binding:"required"`
	Title       string   `json:"title" binding:"required"`
	TargetValue *float64 `json:"target_value"`
	Unit        *string  `json:"unit"`
	TargetDate  *string  `json:"target_date"`
}

type LogStepsRequest struct {
	Steps  int    `json:"steps" binding:"required,min=0"`
	Date   string `json:"date"`
	Source string `json:"source"`
}

// ─── JWT middleware ──────────────────────────

type JWTClaims struct {
	UserID string `json:"user_id"`
	Email  string `json:"email"`
	jwtlib.RegisteredClaims
}

func authMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if !strings.HasPrefix(h, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "missing token"})
			return
		}
		claims := &JWTClaims{}
		_, err := jwtlib.ParseWithClaims(h[7:], claims, func(t *jwtlib.Token) (interface{}, error) {
			return []byte(os.Getenv("JWT_SECRET")), nil
		})
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "invalid token"})
			return
		}
		c.Set("user_id", claims.UserID)
		c.Next()
	}
}

// ─── Handlers ───────────────────────────────

type Server struct{ db *pgxpool.Pool }

func (s *Server) getExercises(c *gin.Context) {
	category := c.Query("category")
	ctx := c.Request.Context()

	query := `SELECT id, name, category, muscle_groups, equipment, difficulty, instructions, youtube_video_id, calories_per_min FROM exercises`
	args := []interface{}{}
	if category != "" {
		query += " WHERE category = $1"
		args = append(args, category)
	}
	query += " ORDER BY name"

	rows, err := s.db.Query(ctx, query, args...)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	defer rows.Close()

	var exercises []Exercise
	for rows.Next() {
		var e Exercise
		rows.Scan(&e.ID, &e.Name, &e.Category, &e.MuscleGroups, &e.Equipment,
			&e.Difficulty, &e.Instructions, &e.YoutubeVideoID, &e.CaloriesPerMin)
		exercises = append(exercises, e)
	}
	c.JSON(http.StatusOK, exercises)
}

func (s *Server) logWorkout(c *gin.Context) {
	userID := c.GetString("user_id")
	var req LogSessionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var session WorkoutSession
	err := s.db.QueryRow(c.Request.Context(), `
		INSERT INTO workout_sessions (user_id, name, status, duration_min, calories_burned, notes, completed_at)
		VALUES ($1, $2, 'completed', $3, $4, $5, NOW())
		RETURNING id, user_id, name, status, started_at, completed_at, duration_min, calories_burned, notes
	`, userID, req.Name, req.DurationMin, req.CaloriesBurned, req.Notes).Scan(
		&session.ID, &session.UserID, &session.Name, &session.Status,
		&session.StartedAt, &session.CompletedAt, &session.DurationMin,
		&session.CaloriesBurned, &session.Notes,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, session)
}

func (s *Server) getWorkoutHistory(c *gin.Context) {
	userID := c.GetString("user_id")
	rows, err := s.db.Query(c.Request.Context(), `
		SELECT id, user_id, name, status, started_at, completed_at, duration_min, calories_burned, notes
		FROM workout_sessions WHERE user_id = $1 ORDER BY started_at DESC LIMIT 30
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	defer rows.Close()

	var sessions []WorkoutSession
	for rows.Next() {
		var ws WorkoutSession
		rows.Scan(&ws.ID, &ws.UserID, &ws.Name, &ws.Status, &ws.StartedAt,
			&ws.CompletedAt, &ws.DurationMin, &ws.CaloriesBurned, &ws.Notes)
		sessions = append(sessions, ws)
	}
	c.JSON(http.StatusOK, sessions)
}

func (s *Server) logWeight(c *gin.Context) {
	userID := c.GetString("user_id")
	var req LogWeightRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	var wl WeightLog
	err := s.db.QueryRow(c.Request.Context(), `
		INSERT INTO weight_logs (user_id, weight_kg) VALUES ($1, $2)
		RETURNING id, user_id, weight_kg, recorded_at
	`, userID, req.WeightKg).Scan(&wl.ID, &wl.UserID, &wl.WeightKg, &wl.RecordedAt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, wl)
}

func (s *Server) getWeightHistory(c *gin.Context) {
	userID := c.GetString("user_id")
	rows, err := s.db.Query(c.Request.Context(), `
		SELECT id, user_id, weight_kg, recorded_at FROM weight_logs
		WHERE user_id = $1 ORDER BY recorded_at DESC LIMIT 90
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	defer rows.Close()
	var logs []WeightLog
	for rows.Next() {
		var wl WeightLog
		rows.Scan(&wl.ID, &wl.UserID, &wl.WeightKg, &wl.RecordedAt)
		logs = append(logs, wl)
	}
	c.JSON(http.StatusOK, logs)
}

func (s *Server) createGoal(c *gin.Context) {
	userID := c.GetString("user_id")
	var req CreateGoalRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	var g FitnessGoal
	err := s.db.QueryRow(c.Request.Context(), `
		INSERT INTO fitness_goals (user_id, type, title, target_value, unit, target_date)
		VALUES ($1, $2, $3, $4, $5, $6::date)
		RETURNING id, user_id, type, title, target_value, current_value, unit, target_date::text, is_completed, created_at
	`, userID, req.Type, req.Title, req.TargetValue, req.Unit, req.TargetDate).Scan(
		&g.ID, &g.UserID, &g.Type, &g.Title, &g.TargetValue, &g.CurrentValue,
		&g.Unit, &g.TargetDate, &g.IsCompleted, &g.CreatedAt,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, g)
}

func (s *Server) getGoals(c *gin.Context) {
	userID := c.GetString("user_id")
	rows, err := s.db.Query(c.Request.Context(), `
		SELECT id, user_id, type, title, target_value, current_value, unit, target_date::text, is_completed, created_at
		FROM fitness_goals WHERE user_id = $1 ORDER BY created_at DESC
	`, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	defer rows.Close()
	var goals []FitnessGoal
	for rows.Next() {
		var g FitnessGoal
		rows.Scan(&g.ID, &g.UserID, &g.Type, &g.Title, &g.TargetValue, &g.CurrentValue,
			&g.Unit, &g.TargetDate, &g.IsCompleted, &g.CreatedAt)
		goals = append(goals, g)
	}
	c.JSON(http.StatusOK, goals)
}

func (s *Server) logSteps(c *gin.Context) {
	userID := c.GetString("user_id")
	var req LogStepsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	stepDate := req.Date
	if stepDate == "" {
		stepDate = time.Now().Format("2006-01-02")
	}
	source := req.Source
	if source == "" {
		source = "manual"
	}
	var sl StepLog
	err := s.db.QueryRow(c.Request.Context(), `
		INSERT INTO step_logs (user_id, steps, date, source)
		VALUES ($1, $2, $3::date, $4)
		ON CONFLICT (user_id, date) DO UPDATE SET steps = EXCLUDED.steps, source = EXCLUDED.source
		RETURNING id, user_id, steps, date::text, source
	`, userID, req.Steps, stepDate, source).Scan(&sl.ID, &sl.UserID, &sl.Steps, &sl.Date, &sl.Source)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, sl)
}

func (s *Server) getWeeklyStats(c *gin.Context) {
	userID := c.GetString("user_id")
	ctx := c.Request.Context()

	var workouts int
	var totalMin, totalCal *int
	s.db.QueryRow(ctx, `
		SELECT COUNT(*), SUM(duration_min), SUM(calories_burned) FROM workout_sessions
		WHERE user_id = $1 AND started_at >= NOW() - INTERVAL '7 days'
	`, userID).Scan(&workouts, &totalMin, &totalCal)

	var steps *int
	s.db.QueryRow(ctx, `
		SELECT SUM(steps) FROM step_logs WHERE user_id = $1 AND date >= CURRENT_DATE - 6
	`, userID).Scan(&steps)

	c.JSON(http.StatusOK, gin.H{
		"workouts_count":      workouts,
		"total_duration_min":  totalMin,
		"total_calories":      totalCal,
		"total_steps_week":    steps,
	})
}

func main() {
	_ = godotenv.Load()
	ctx := context.Background()

	db, err := pgxpool.New(ctx, os.Getenv("DB_URL"))
	if err != nil {
		log.Fatalf("db: %v", err)
	}
	defer db.Close()

	srv := &Server{db: db}
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())

	r.GET("/health", func(c *gin.Context) { c.JSON(200, gin.H{"status": "ok", "service": "fitness"}) })

	api := r.Group("/api/v1/fitness", authMiddleware())
	{
		api.GET("/exercises",        srv.getExercises)
		api.POST("/sessions",        srv.logWorkout)
		api.GET("/sessions",         srv.getWorkoutHistory)
		api.POST("/weight",          srv.logWeight)
		api.GET("/weight",           srv.getWeightHistory)
		api.POST("/goals",           srv.createGoal)
		api.GET("/goals",            srv.getGoals)
		api.POST("/steps",           srv.logSteps)
		api.GET("/stats/weekly",     srv.getWeeklyStats)
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8003"
	}
	log.Printf("🚀  Fitness service on :%s", port)
	log.Fatal(r.Run(fmt.Sprintf(":%s", port)))
}
