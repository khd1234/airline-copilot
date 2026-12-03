package com.example.bookingcore.pending;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface PendingActionRepository extends JpaRepository<PendingAction, UUID> {

    // Ownership is part of the query: other users' actions simply don't exist for you.
    Optional<PendingAction> findByIdAndUserId(UUID id, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from PendingAction a where a.id = :id and a.user.id = :userId")
    Optional<PendingAction> findForUpdate(@Param("id") UUID id, @Param("userId") Long userId);

    Optional<PendingAction> findByUserIdAndIdempotencyKey(Long userId, String idempotencyKey);

    List<PendingAction> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<PendingAction> findByUserIdAndStatusOrderByCreatedAtDesc(Long userId, PendingActionStatus status);
}