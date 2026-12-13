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

import jakarta.validation.Valid;

@RestController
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
    public BookingDto get(@PathVariable String pnr, @AuthenticationPrincipal Jwt jwt) {
        return service.getByPnr(pnr, userId(jwt));
    }

    @GetMapping("/bookings")
    public List<BookingDto> mine(@AuthenticationPrincipal Jwt jwt) {
        return service.listMine(userId(jwt));
    }

    @PostMapping("/bookings")
    public ResponseEntity<BookingDto> create(@Valid @RequestBody CreateBookingRequest request,
                                             @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
                                             @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.create(request, userId(jwt), idempotencyKey));
    }

    @PostMapping("/bookings/{pnr}/pay")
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
    public CancellationDto cancellationQuote(@PathVariable String pnr,
                                             @AuthenticationPrincipal Jwt jwt) {
        return cancellationService.quote(pnr, userId(jwt));
    }

    @PostMapping("/bookings/{pnr}/cancel")
    public CancellationDto cancel(@PathVariable String pnr, @AuthenticationPrincipal Jwt jwt) {
        return cancellationService.cancel(pnr, userId(jwt));
    }

    @GetMapping("/bookings/{pnr}/payments")
    public List<PaymentDto> getPayments(@PathVariable String pnr, @AuthenticationPrincipal Jwt jwt) {
        return paymentService.getPaymentsForBooking(pnr, userId(jwt));
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
