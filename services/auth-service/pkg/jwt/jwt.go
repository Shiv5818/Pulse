package jwt

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"os"
	"time"

	jwtlib "github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

const (
	AccessTokenTTL  = 15 * time.Minute
	RefreshTokenTTL = 7 * 24 * time.Hour
)

type Claims struct {
	UserID    string `json:"user_id"`
	Email     string `json:"email"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	jwtlib.RegisteredClaims
}

func GenerateAccessToken(userID uuid.UUID, email, firstName, lastName string) (string, error) {
	claims := Claims{
		UserID:    userID.String(),
		Email:     email,
		FirstName: firstName,
		LastName:  lastName,
		RegisteredClaims: jwtlib.RegisteredClaims{
			ExpiresAt: jwtlib.NewNumericDate(time.Now().Add(AccessTokenTTL)),
			IssuedAt:  jwtlib.NewNumericDate(time.Now()),
			Issuer:    "pulse-auth",
		},
	}
	token := jwtlib.NewWithClaims(jwtlib.SigningMethodHS256, claims)
	return token.SignedString([]byte(os.Getenv("JWT_SECRET")))
}

func GenerateRefreshToken() (string, string, error) {
	rawToken := fmt.Sprintf("%s-%d", uuid.New().String(), time.Now().UnixNano())
	hash := fmt.Sprintf("%x", sha256.Sum256([]byte(rawToken)))
	return rawToken, hash, nil
}

func ValidateAccessToken(tokenStr string) (*Claims, error) {
	token, err := jwtlib.ParseWithClaims(tokenStr, &Claims{}, func(t *jwtlib.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwtlib.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		}
		return []byte(os.Getenv("JWT_SECRET")), nil
	})
	if err != nil {
		return nil, err
	}
	claims, ok := token.Claims.(*Claims)
	if !ok || !token.Valid {
		return nil, errors.New("invalid token")
	}
	return claims, nil
}

func HashRefreshToken(raw string) string {
	return fmt.Sprintf("%x", sha256.Sum256([]byte(raw)))
}
