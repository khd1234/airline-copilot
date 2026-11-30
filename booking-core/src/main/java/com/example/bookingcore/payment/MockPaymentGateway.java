package com.example.bookingcore.payment;

import java.util.UUID;

import org.springframework.stereotype.Component;

/** Pretend payment provider for development. Swap for a real one later. */
@Component
public class MockPaymentGateway implements PaymentGateway {

    @Override
    public GatewayResult charge(String paymentToken, int amountInr) {
        return switch (paymentToken) {
            case "tok_success" -> GatewayResult.ok("ch_" + UUID.randomUUID());
            case "tok_fail" -> GatewayResult.declined("Card declined by issuer");
            default -> GatewayResult.declined("Unknown payment token");
        };
    }

    @Override
    public GatewayResult refund(String chargeReference, int amountInr) {
        return GatewayResult.ok("re_" + UUID.randomUUID());
    }
}