package main

import (
	"context"
	"fmt"
	"log"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"github.com/pulse/auth-service/internal/handler"
	"github.com/pulse/auth-service/internal/repository"
	"github.com/pulse/auth-service/internal/service"
	"github.com/redis/go-redis/v9"
)

func main() {
	_ = godotenv.Load()

	ctx := context.Background()

	// ─── Database ───────────────────────────
	db, err := pgxpool.New(ctx, os.Getenv("DB_URL"))
	if err != nil {
		log.Fatalf("cannot connect to postgres: %v", err)
	}
	defer db.Close()
	if err = db.Ping(ctx); err != nil {
		log.Fatalf("postgres ping failed: %v", err)
	}
	log.Println("✅  Connected to PostgreSQL")

	// ─── Redis ──────────────────────────────
	opt, err := redis.ParseURL(os.Getenv("REDIS_URL"))
	if err != nil {
		log.Fatalf("cannot parse redis url: %v", err)
	}
	rdb := redis.NewClient(opt)
	if _, err = rdb.Ping(ctx).Result(); err != nil {
		log.Fatalf("redis ping failed: %v", err)
	}
	log.Println("✅  Connected to Redis")

	// ─── Wire up ────────────────────────────
	userRepo  := repository.NewUserRepository(db)
	tokenRepo := repository.NewTokenRepository(db)
	authSvc   := service.NewAuthService(userRepo, tokenRepo, rdb)
	authH     := handler.NewAuthHandler(authSvc)

	// ─── Router ─────────────────────────────
	if os.Getenv("GIN_MODE") == "" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())

	r.GET("/health", authH.Health)

	v1 := r.Group("/api/v1/auth")
	{
		v1.POST("/register",        authH.Register)
		v1.POST("/login",           authH.Login)
		v1.POST("/refresh",         authH.Refresh)
		v1.POST("/logout",          authH.Logout)
		v1.GET("/validate",         authH.ValidateToken)  // called by gateway
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8001"
	}

	log.Printf("🚀  Auth service listening on :%s", port)
	if err = r.Run(fmt.Sprintf(":%s", port)); err != nil {
		log.Fatalf("server failed: %v", err)
	}
}
