package com.example.bookingcore.audit;

import org.springframework.stereotype.Service;

@Service
public class AuditService {

    private final AuditEventRepository events;

    public AuditService(AuditEventRepository events) {
        this.events = events;
    }

    // No @Transactional here on purpose: it joins the caller's transaction,
    // so the audit row commits or rolls back together with the change it describes.
    public void record(Long userId, String source, String action,
                       String entityType, String entityId, String detail) {
        events.save(new AuditEvent(userId, source, action, entityType, entityId, detail));
    }
}