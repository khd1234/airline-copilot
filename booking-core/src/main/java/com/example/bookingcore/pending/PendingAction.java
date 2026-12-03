package com.example.bookingcore.pending;

import java.time.LocalDateTime;
import java.util.UUID;

import com.example.bookingcore.user.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "pending_actions",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "idempotency_key"}))
public class PendingAction {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PendingActionType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PendingActionStatus status;

    // What to execute, saved as JSON (a CreateBookingRequest, or {"pnr": "..."}).
    @Column(columnDefinition = "text")
    private String payload;

    @Column(length = 500)
    private String summary;          // the sentence a human reads on the approval card

    private int quotedAmountInr;     // BOOK: price to pay. CANCEL: refund promised.
    private String idempotencyKey;   // optional; unique per user
    private String source;           // who proposed it: "agent", "ui", "api"
    private String resultPnr;

    @Column(length = 500)
    private String failureReason;

    private LocalDateTime createdAt;
    private LocalDateTime expiresAt;
    private LocalDateTime resolvedAt;

    protected PendingAction() {}

    public PendingAction(User user, PendingActionType type, String payload, String summary,
                         int quotedAmountInr, String idempotencyKey, String source,
                         int validMinutes) {
        this.id = UUID.randomUUID();
        this.user = user;
        this.type = type;
        this.status = PendingActionStatus.PENDING;
        this.payload = payload;
        this.summary = summary;
        this.quotedAmountInr = quotedAmountInr;
        this.idempotencyKey = idempotencyKey;
        this.source = source;
        this.createdAt = LocalDateTime.now();
        this.expiresAt = createdAt.plusMinutes(validMinutes);
    }

    // State changes live in the entity, like Booking.cancel().
    public void markApproved(String pnr) {
        this.status = PendingActionStatus.APPROVED;
        this.resultPnr = pnr;
        this.resolvedAt = LocalDateTime.now();
    }

    public void markRejected() {
        this.status = PendingActionStatus.REJECTED;
        this.resolvedAt = LocalDateTime.now();
    }

    public void markExpired() {
        this.status = PendingActionStatus.EXPIRED;
        this.failureReason = "Proposal expired before it was approved";
        this.resolvedAt = LocalDateTime.now();
    }

    public void markStale(String reason) {
        this.status = PendingActionStatus.STALE;
        this.failureReason = reason;
        this.resolvedAt = LocalDateTime.now();
    }

    public void markFailed(String reason) {
        this.status = PendingActionStatus.FAILED;
        this.failureReason = reason;
        this.resolvedAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public PendingActionType getType() { return type; }
    public PendingActionStatus getStatus() { return status; }
    public String getPayload() { return payload; }
    public String getSummary() { return summary; }
    public int getQuotedAmountInr() { return quotedAmountInr; }
    public String getSource() { return source; }
    public String getResultPnr() { return resultPnr; }
    public String getFailureReason() { return failureReason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getExpiresAt() { return expiresAt; }
}