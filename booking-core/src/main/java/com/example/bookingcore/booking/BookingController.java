package com.example.bookingcore.booking;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import com.example.bookingcore.common.PaymentDeclinedException;
import com.example.bookingcore.payment.PayRequest;
import com.example.bookingcore.payment.PaymentDto;
import com.example.bookingcore.payment.PaymentService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@Tag(name = "Bookings", description = "Create, view, pay for and cancel bookings")
public class BookingController {

    private final BookingService service;
    private final PaymentService paymentService;
    private final CancellationService cancellationService;

    public BookingController(BookingService service, PaymentService paymentService,
                             CancellationService cancellationService) {
        this.service = service;
        this.paymentService = paymentService;
        this.cancellationService = cancellationService;
    }

    @GetMapping("/bookings/{pnr}")
    @Operation(summary = "Get a booking", description = "Returns a booking owned by the authenticated user.")
    @ApiResponse(responseCode = "404", description = "Booking not found for this user")
    public BookingDto get(@PathVariable String pnr, @AuthenticationPrincipal Jwt jwt) {
        return service.getByPnr(pnr, userId(jwt));
    }

    @GetMapping("/bookings")
    @Operation(summary = "List my bookings", description = "Returns the authenticated user's bookings, newest first.")
    public List<BookingDto> mine(@AuthenticationPrincipal Jwt jwt) {
        return service.listMine(userId(jwt));
    }

    @PostMapping("/bookings")
    @Operation(summary = "Create a booking",
            description = "Creates a PENDING_PAYMENT booking and reserves seats. "
                    + "An optional Idempotency-Key makes retries by the same user return the same booking.")
    @ApiResponse(responseCode = "201", description = "Booking created, or existing booking returned for a repeated key")
    @ApiResponse(responseCode = "400", description = "Invalid booking details or flight has departed")
    @ApiResponse(responseCode = "404", description = "User or flight not found")
    @ApiResponse(responseCode = "409", description = "Not enough seats available")
    public ResponseEntity<BookingDto> create(@Valid @RequestBody CreateBookingRequest request,
                                             @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
                                             @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.create(request, userId(jwt), idempotencyKey));
    }

    @PostMapping("/bookings/{pnr}/pay")
    @Operation(summary = "Pay for a booking",
            description = "Moves PENDING_PAYMENT to CONFIRMED. Test tokens: tok_success, tok_fail.")
    @ApiResponse(responseCode = "402", description = "Card declined; the failed attempt is still recorded")
    @ApiResponse(responseCode = "404", description = "Booking not found for this user")
    @ApiResponse(responseCode = "409", description = "Booking is not awaiting payment")
    public BookingDto pay(@PathVariable String pnr, @Valid @RequestBody PayRequest request,
                          @AuthenticationPrincipal Jwt jwt) {
        PaymentService.PaymentResult result =
                paymentService.pay(pnr, userId(jwt), request.paymentToken());
        if (result.declined()) {
            // Thrown AFTER the service committed, so the FAILED payment record is kept.
            throw new PaymentDeclinedException(result.declineReason());
        }
        return result.booking();
    }

    @GetMapping("/bookings/{pnr}/cancellation-quote")
    @Operation(summary = "Preview a cancellation", description = "Shows the current refund and fee. Changes nothing; a quote is not required before cancelling.")
    @ApiResponse(responseCode = "400", description = "Flight has already departed")
    @ApiResponse(responseCode = "404", description = "Booking not found for this user")
    @ApiResponse(responseCode = "409", description = "Booking is already cancelled")
    public CancellationDto cancellationQuote(@PathVariable String pnr,
                                             @AuthenticationPrincipal Jwt jwt) {
        return cancellationService.quote(pnr, userId(jwt));
    }

    @PostMapping("/bookings/{pnr}/cancel")
    @Operation(summary = "Cancel a booking",
            description = "Cancels immediately, releases its seats, and records any refund. Recalculates the refund during cancellation.")
    @ApiResponse(responseCode = "400", description = "Flight has already departed")
    @ApiResponse(responseCode = "404", description = "Booking not found for this user")
    @ApiResponse(responseCode = "409", description = "Booking is already cancelled")
    public CancellationDto cancel(@PathVariable String pnr, @AuthenticationPrincipal Jwt jwt) {
        return cancellationService.cancel(pnr, userId(jwt));
    }

    @GetMapping("/bookings/{pnr}/payments")
    @Operation(summary = "List booking payments", description = "Returns the payment and refund ledger for a booking owned by the authenticated user.")
    @ApiResponse(responseCode = "404", description = "Booking not found for this user")
    public List<PaymentDto> getPayments(@PathVariable String pnr, @AuthenticationPrincipal Jwt jwt) {
        return paymentService.getPaymentsForBooking(pnr, userId(jwt));
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
