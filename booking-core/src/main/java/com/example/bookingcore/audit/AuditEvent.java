package com.example.bookingcore.audit;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "audit_events")
public class AuditEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long userId;
    private String source;        // "agent", "ui", "api" ...
    private String action;        // ACTION_PROPOSED, ACTION_APPROVED ...
    private String entityType;    // PENDING_ACTION
    private String entityId;

    @Column(length = 1000)
    private String detail;

    private LocalDateTime createdAt;

    protected AuditEvent() {}

    public AuditEvent(Long userId, String source, String action,
                      String entityType, String entityId, String detail) {
        this.userId = userId;
        this.source = source;
        this.action = action;
        this.entityType = entityType;
        this.entityId = entityId;
        this.detail = detail;
        this.createdAt = LocalDateTime.now();
    }
}