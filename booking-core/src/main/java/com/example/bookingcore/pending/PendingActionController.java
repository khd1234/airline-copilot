package com.example.bookingcore.pending;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.bookingcore.booking.CreateBookingRequest;
import com.example.bookingcore.common.ConflictException;
import com.example.bookingcore.common.PaymentDeclinedException;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/pending-actions")
public class PendingActionController {

    private final PendingActionService service;

    public PendingActionController(PendingActionService service) {
        this.service = service;
    }

    @PostMapping("/book")
    public ResponseEntity<PendingActionDto> proposeBook(
            @Valid @RequestBody CreateBookingRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @RequestHeader(value = "X-Source", defaultValue = "api") String source,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.proposeBook(request, userId(jwt), key, source));
    }

    @PostMapping("/cancel")
    public ResponseEntity<PendingActionDto> proposeCancel(
            @Valid @RequestBody ProposeCancelRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @RequestHeader(value = "X-Source", defaultValue = "api") String source,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.proposeCancel(request.pnr(), userId(jwt), key, source));
    }

    @GetMapping
    public List<PendingActionDto> list(@RequestParam(required = false) PendingActionStatus status,
                                       @AuthenticationPrincipal Jwt jwt) {
        return service.list(userId(jwt), status);
    }

    @GetMapping("/{id}")
    public PendingActionDto get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.get(id, userId(jwt));
    }

    @PostMapping("/{id}/approve")
    public PendingActionDto approve(@PathVariable UUID id,
                                    @RequestBody(required = false) ApproveRequest request,
                                    @AuthenticationPrincipal Jwt jwt) {
        PendingActionDto result = service.approve(
                id, userId(jwt), request == null ? null : request.paymentToken());

        // The service committed first, so audit and ledger rows are kept. Now map to HTTP.
        switch (result.status()) {
            case "FAILED" -> throw new PaymentDeclinedException(result.failureReason());
            case "STALE", "EXPIRED" -> throw new ConflictException(result.failureReason());
            default -> { }
        }
        return result;
    }

    @PostMapping("/{id}/reject")
    public PendingActionDto reject(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.reject(id, userId(jwt));
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}