package repository

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/pulse/auth-service/internal/domain"
)

type UserRepository struct {
	db *pgxpool.Pool
}

func NewUserRepository(db *pgxpool.Pool) *UserRepository {
	return &UserRepository{db: db}
}

func (r *UserRepository) Create(ctx context.Context, email, passwordHash string) (*domain.User, error) {
	user := &domain.User{}
	err := r.db.QueryRow(ctx, `
		INSERT INTO users (email, password_hash)
		VALUES ($1, $2)
		RETURNING id, email, is_verified, is_active, created_at, updated_at
	`, email, passwordHash).Scan(
		&user.ID, &user.Email, &user.IsVerified, &user.IsActive,
		&user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("create user: %w", err)
	}
	return user, nil
}

func (r *UserRepository) FindByEmail(ctx context.Context, email string) (*domain.User, error) {
	user := &domain.User{}
	err := r.db.QueryRow(ctx, `
		SELECT id, email, password_hash, is_verified, is_active, created_at, updated_at
		FROM users WHERE email = $1 AND is_active = TRUE
	`, email).Scan(
		&user.ID, &user.Email, &user.PasswordHash, &user.IsVerified,
		&user.IsActive, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("find user by email: %w", err)
	}
	return user, nil
}

func (r *UserRepository) FindByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	user := &domain.User{}
	err := r.db.QueryRow(ctx, `
		SELECT id, email, password_hash, is_verified, is_active, created_at, updated_at
		FROM users WHERE id = $1 AND is_active = TRUE
	`, id).Scan(
		&user.ID, &user.Email, &user.PasswordHash, &user.IsVerified,
		&user.IsActive, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("find user by id: %w", err)
	}
	return user, nil
}

func (r *UserRepository) ExistsByEmail(ctx context.Context, email string) (bool, error) {
	var exists bool
	err := r.db.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE email = $1)`, email).Scan(&exists)
	return exists, err
}

func (r *UserRepository) MarkVerified(ctx context.Context, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `UPDATE users SET is_verified = TRUE WHERE id = $1`, userID)
	return err
}

// ─── Refresh Token Repository ───────────────

type TokenRepository struct {
	db *pgxpool.Pool
}

func NewTokenRepository(db *pgxpool.Pool) *TokenRepository {
	return &TokenRepository{db: db}
}

func (r *TokenRepository) SaveRefreshToken(ctx context.Context, userID uuid.UUID, tokenHash, userAgent, ip string, expiresAt interface{}) error {
	_, err := r.db.Exec(ctx, `
		INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address)
		VALUES ($1, $2, $3, $4, $5)
	`, userID, tokenHash, expiresAt, userAgent, ip)
	return err
}

func (r *TokenRepository) FindRefreshToken(ctx context.Context, tokenHash string) (*domain.RefreshToken, error) {
	rt := &domain.RefreshToken{}
	err := r.db.QueryRow(ctx, `
		SELECT id, user_id, token_hash, expires_at, revoked, created_at
		FROM refresh_tokens WHERE token_hash = $1
	`, tokenHash).Scan(&rt.ID, &rt.UserID, &rt.TokenHash, &rt.ExpiresAt, &rt.Revoked, &rt.CreatedAt)
	if err != nil {
		return nil, err
	}
	return rt, nil
}

func (r *TokenRepository) RevokeRefreshToken(ctx context.Context, tokenHash string) error {
	_, err := r.db.Exec(ctx, `UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1`, tokenHash)
	return err
}

func (r *TokenRepository) RevokeAllUserTokens(ctx context.Context, userID uuid.UUID) error {
	_, err := r.db.Exec(ctx, `UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1`, userID)
	return err
}

// ─── OAuth Repository ────────────────────────

type OAuthRepository struct {
	db *pgxpool.Pool
}

func NewOAuthRepository(db *pgxpool.Pool) *OAuthRepository {
	return &OAuthRepository{db: db}
}

func (r *OAuthRepository) FindOrCreate(ctx context.Context, provider, providerID, email string) (*domain.User, bool, error) {
	// Try to find by OAuth
	var userID uuid.UUID
	err := r.db.QueryRow(ctx, `
		SELECT u.id FROM users u
		JOIN oauth_accounts oa ON oa.user_id = u.id
		WHERE oa.provider = $1 AND oa.provider_id = $2
	`, provider, providerID).Scan(&userID)

	if err == nil {
		// Found existing OAuth user
		user, err := (&UserRepository{db: r.db}).FindByID(ctx, userID)
		return user, false, err
	}

	// Try to find by email
	var existingUser domain.User
	emailErr := r.db.QueryRow(ctx, `
		SELECT id, email, is_verified, is_active, created_at, updated_at
		FROM users WHERE email = $1
	`, email).Scan(&existingUser.ID, &existingUser.Email, &existingUser.IsVerified,
		&existingUser.IsActive, &existingUser.CreatedAt, &existingUser.UpdatedAt)

	tx, txErr := r.db.Begin(ctx)
	if txErr != nil {
		return nil, false, txErr
	}
	defer tx.Rollback(ctx)

	var finalUserID uuid.UUID
	isNew := false

	if emailErr != nil {
		// Create new user
		err = tx.QueryRow(ctx, `
			INSERT INTO users (email, is_verified) VALUES ($1, TRUE)
			RETURNING id
		`, email).Scan(&finalUserID)
		if err != nil {
			return nil, false, err
		}
		isNew = true
	} else {
		finalUserID = existingUser.ID
		_, _ = tx.Exec(ctx, `UPDATE users SET is_verified = TRUE WHERE id = $1`, finalUserID)
	}

	// Link OAuth account
	_, err = tx.Exec(ctx, `
		INSERT INTO oauth_accounts (user_id, provider, provider_id) VALUES ($1, $2, $3)
		ON CONFLICT (provider, provider_id) DO NOTHING
	`, finalUserID, provider, providerID)
	if err != nil {
		return nil, false, err
	}

	if err = tx.Commit(ctx); err != nil {
		return nil, false, err
	}

	user, err := (&UserRepository{db: r.db}).FindByID(ctx, finalUserID)
	return user, isNew, err
}
