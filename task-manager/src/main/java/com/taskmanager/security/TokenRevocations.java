package com.taskmanager.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HexFormat;

@Component
public class TokenRevocations {
    private final JdbcTemplate database;
    private final RedisTemplate<String, String> redis;
    private final String redisPrefix;
    private final boolean usePostgres;

    public TokenRevocations(JdbcTemplate database, RedisTemplate<String, String> redis,
                            @Value("${app.jwt.redis-prefix}") String redisPrefix,
                            @Value("${app.jwt.revocations:redis}") String storage) {
        this.database = database;
        this.redis = redis;
        this.redisPrefix = redisPrefix;
        usePostgres = switch (storage) {
            case "postgres" -> true;
            case "redis" -> false;
            default -> throw new IllegalArgumentException("Unsupported JWT revocation storage");
        };
    }

    public boolean contains(String token) {
        if (!usePostgres) return Boolean.TRUE.equals(redis.hasKey(redisPrefix + token));
        return Boolean.TRUE.equals(database.queryForObject(
                "select exists (select 1 from revoked_tokens where token_hash = ?)",
                Boolean.class, hash(token)));
    }

    public void add(String token, Instant expiresAt) {
        Duration remaining = Duration.between(Instant.now(), expiresAt);
        if (remaining.isNegative() || remaining.isZero()) return;
        if (!usePostgres) {
            redis.opsForValue().set(redisPrefix + token, "true", remaining);
            return;
        }

        database.update("""
                insert into revoked_tokens (token_hash, expires_at) values (?, ?)
                on conflict (token_hash) do nothing
                """, hash(token), expiresAt.atOffset(ZoneOffset.UTC));
        database.update("delete from revoked_tokens where expires_at <= current_timestamp");
    }

    private String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException("SHA-256 is unavailable", error);
        }
    }
}
