package com.example.bookingcore.payment;

public interface PaymentGateway {

    GatewayResult charge(String paymentToken, int amountInr);

    GatewayResult refund(String chargeReference, int amountInr);

    record GatewayResult(boolean success, String reference, String failureReason) {
        static GatewayResult ok(String reference) {
            return new GatewayResult(true, reference, null);
        }

        static GatewayResult declined(String reason) {
            return new GatewayResult(false, null, reason);
        }
    }
}