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

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@Tag(name = "Pending actions", description = "Manage pending actions for bookings")
@RequestMapping("/pending-actions")
public class PendingActionController {

    private final PendingActionService service;

    public PendingActionController(PendingActionService service) {
        this.service = service;
    }

    @PostMapping("/book")
    @Operation(summary = "Propose a booking",
            description = "Creates a proposal only; it does not reserve seats. Approve it to recheck the price, create the booking, and attempt payment.")
    @ApiResponse(responseCode = "201", description = "Proposal created, or existing proposal returned for a repeated idempotency key")
    @ApiResponse(responseCode = "400", description = "Invalid booking details or flight has departed")
    @ApiResponse(responseCode = "404", description = "Flight not found")
    public ResponseEntity<PendingActionDto> proposeBook(
            @Valid @RequestBody CreateBookingRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @RequestHeader(value = "X-Source", defaultValue = "api") String source,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.proposeBook(request, userId(jwt), key, source));
    }

    @PostMapping("/cancel")
    @Operation(summary = "Propose a cancellation",
            description = "Creates a cancellation proposal without changing the booking. Approve it to recheck the refund and cancel if it is unchanged.")
    @ApiResponse(responseCode = "201", description = "Proposal created, or existing proposal returned for a repeated idempotency key")
    @ApiResponse(responseCode = "400", description = "Flight has already departed")
    @ApiResponse(responseCode = "404", description = "Booking not found for this user")
    @ApiResponse(responseCode = "409", description = "Booking cannot be cancelled")
    public ResponseEntity<PendingActionDto> proposeCancel(
            @Valid @RequestBody ProposeCancelRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @RequestHeader(value = "X-Source", defaultValue = "api") String source,
            @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.proposeCancel(request.pnr(), userId(jwt), key, source));
    }

    @GetMapping
    @Operation(summary = "List my pending actions", description = "Lists this user's pending actions; optionally filter by status.")
    public List<PendingActionDto> list(@RequestParam(required = false) PendingActionStatus status,
                                       @AuthenticationPrincipal Jwt jwt) {
        return service.list(userId(jwt), status);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a pending action", description = "Returns an action owned by the authenticated user.")
    @ApiResponse(responseCode = "404", description = "Pending action not found for this user")
    public PendingActionDto get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.get(id, userId(jwt));
    }

    @PostMapping("/{id}/approve")
    @Operation(summary = "Approve a pending action",
            description = "Executes a booking or cancellation. Booking approval requires payment_token; prices and refunds are rechecked before execution.")
    @ApiResponse(responseCode = "400", description = "Booking approval is missing payment_token")
    @ApiResponse(responseCode = "402", description = "Booking payment declined; the failed attempt is recorded")
    @ApiResponse(responseCode = "404", description = "Pending action or related booking not found")
    @ApiResponse(responseCode = "409", description = "Action is no longer pending, expired, or its quoted amount changed")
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
    @Operation(summary = "Reject a pending action", description = "Rejects an action that is still pending; no booking or cancellation is performed.")
    @ApiResponse(responseCode = "404", description = "Pending action not found for this user")
    @ApiResponse(responseCode = "409", description = "Action is no longer pending")
    public PendingActionDto reject(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.reject(id, userId(jwt));
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
