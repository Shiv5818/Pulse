package service

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/pulse/auth-service/internal/domain"
	"github.com/pulse/auth-service/internal/repository"
	jwtpkg "github.com/pulse/auth-service/pkg/jwt"
	"github.com/redis/go-redis/v9"
	"golang.org/x/crypto/bcrypt"
)

var (
	ErrEmailExists     = errors.New("email already registered")
	ErrInvalidCreds    = errors.New("invalid email or password")
	ErrTokenExpired    = errors.New("token expired")
	ErrTokenRevoked    = errors.New("token revoked")
	ErrUserNotFound    = errors.New("user not found")
	ErrAccountInactive = errors.New("account is inactive")
)

type AuthService struct {
	userRepo  *repository.UserRepository
	tokenRepo *repository.TokenRepository
	rdb       *redis.Client
}

func NewAuthService(
	userRepo *repository.UserRepository,
	tokenRepo *repository.TokenRepository,
	rdb *redis.Client,
) *AuthService {
	return &AuthService{
		userRepo:  userRepo,
		tokenRepo: tokenRepo,
		rdb:       rdb,
	}
}

func (s *AuthService) Register(ctx context.Context, req *domain.RegisterRequest) (*domain.AuthResponse, error) {
	exists, err := s.userRepo.ExistsByEmail(ctx, req.Email)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, ErrEmailExists
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}

	user, err := s.userRepo.Create(ctx, req.Email, string(hash))
	if err != nil {
		return nil, err
	}

	return s.issueTokens(ctx, user, req.FirstName, req.LastName, "", "")
}

func (s *AuthService) Login(ctx context.Context, req *domain.LoginRequest, userAgent, ip string) (*domain.AuthResponse, error) {
	user, err := s.userRepo.FindByEmail(ctx, req.Email)
	if err != nil {
		return nil, ErrInvalidCreds
	}

	if !user.IsActive {
		return nil, ErrAccountInactive
	}

	if user.PasswordHash == nil {
		return nil, errors.New("this account uses social login")
	}

	if err = bcrypt.CompareHashAndPassword([]byte(*user.PasswordHash), []byte(req.Password)); err != nil {
		return nil, ErrInvalidCreds
	}

	// Cache user info for first/last name lookup (stored from profile service event)
	firstName, lastName := s.getUserNames(ctx, user.ID)

	return s.issueTokens(ctx, user, firstName, lastName, userAgent, ip)
}

func (s *AuthService) Refresh(ctx context.Context, rawToken string) (*domain.AuthResponse, error) {
	hash := jwtpkg.HashRefreshToken(rawToken)
	rt, err := s.tokenRepo.FindRefreshToken(ctx, hash)
	if err != nil {
		return nil, ErrTokenExpired
	}
	if rt.Revoked {
		return nil, ErrTokenRevoked
	}
	if time.Now().After(rt.ExpiresAt) {
		return nil, ErrTokenExpired
	}

	user, err := s.userRepo.FindByID(ctx, rt.UserID)
	if err != nil {
		return nil, ErrUserNotFound
	}

	// Rotate refresh token
	_ = s.tokenRepo.RevokeRefreshToken(ctx, hash)
	firstName, lastName := s.getUserNames(ctx, user.ID)
	return s.issueTokens(ctx, user, firstName, lastName, rt.UserAgent, rt.IPAddress)
}

func (s *AuthService) Logout(ctx context.Context, rawToken string) error {
	hash := jwtpkg.HashRefreshToken(rawToken)
	return s.tokenRepo.RevokeRefreshToken(ctx, hash)
}

func (s *AuthService) ValidateToken(ctx context.Context, tokenStr string) (*domain.TokenClaims, error) {
	claims, err := jwtpkg.ValidateAccessToken(tokenStr)
	if err != nil {
		return nil, err
	}
	// Check revocation list in Redis
	revoked, _ := s.rdb.Get(ctx, "revoked:"+claims.UserID).Bool()
	if revoked {
		return nil, ErrTokenRevoked
	}
	return &domain.TokenClaims{
		UserID:    claims.UserID,
		Email:     claims.Email,
		FirstName: claims.FirstName,
		LastName:  claims.LastName,
	}, nil
}

func (s *AuthService) CacheUserNames(ctx context.Context, userID uuid.UUID, firstName, lastName string) {
	key := fmt.Sprintf("user_names:%s", userID.String())
	s.rdb.Set(ctx, key, fmt.Sprintf("%s|%s", firstName, lastName), 24*time.Hour)
}

func (s *AuthService) getUserNames(ctx context.Context, userID uuid.UUID) (string, string) {
	key := fmt.Sprintf("user_names:%s", userID.String())
	val, err := s.rdb.Get(ctx, key).Result()
	if err != nil || len(val) == 0 {
		return "", ""
	}
	for i, c := range val {
		if c == '|' {
			return val[:i], val[i+1:]
		}
	}
	return val, ""
}

func (s *AuthService) issueTokens(ctx context.Context, user *domain.User, firstName, lastName, userAgent, ip string) (*domain.AuthResponse, error) {
	accessToken, err := jwtpkg.GenerateAccessToken(user.ID, user.Email, firstName, lastName)
	if err != nil {
		return nil, err
	}

	rawRefresh, hashRefresh, err := jwtpkg.GenerateRefreshToken()
	if err != nil {
		return nil, err
	}

	expiresAt := time.Now().Add(jwtpkg.RefreshTokenTTL)
	err = s.tokenRepo.SaveRefreshToken(ctx, user.ID, hashRefresh, userAgent, ip, expiresAt)
	if err != nil {
		return nil, err
	}

	return &domain.AuthResponse{
		AccessToken:  accessToken,
		RefreshToken: rawRefresh,
		ExpiresIn:    int(jwtpkg.AccessTokenTTL.Seconds()),
		User: &domain.UserInfo{
			ID:        user.ID,
			Email:     user.Email,
			FirstName: firstName,
			LastName:  lastName,
		},
	}, nil
}
