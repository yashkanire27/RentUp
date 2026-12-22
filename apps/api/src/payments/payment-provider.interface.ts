import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { PaymentProviderName } from '@prisma/client';

export interface CreateOrderRequest {
  amountPaise: number;
  currency: 'INR';
  receipt: string;
  idempotencyKey: string;
  notes?: Record<string, string>;
}

export interface CreateOrderResult {
  provider: PaymentProviderName;
  providerOrderId: string;
  amountPaise: number;
  currency: 'INR';
  upiIntentUri?: string;
  isSandbox: boolean;
}

export interface CreateRefundRequest {
  providerPaymentId: string;
  amountPaise: number;
  idempotencyKey: string;
  reason: string;
}

export interface CreateRefundResult {
  providerRefundId: string;
  status: 'INITIATED' | 'SUCCEEDED';
  isSandbox: boolean;
}

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  createOrder(req: CreateOrderRequest): Promise<CreateOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean;
  createRefund(req: CreateRefundRequest): Promise<CreateRefundResult>;
}

export const PAYMENT_PROVIDER_TOKEN = 'PAYMENT_PROVIDER_TOKEN';

export function computeHmacSha256Hex(rawBody: string, secret: string): string {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyHmacSha256Hex(rawBody: string, signature: string, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = computeHmacSha256Hex(rawBody, secret);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signature.trim(), 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

/**
 * UPI-first SANDBOX payment provider.
 * Strictly refuses to act as a live gateway. No real money is ever charged or held.
 */
@Injectable()
export class SandboxMockPaymentProvider implements PaymentProvider {
  readonly name = PaymentProviderName.SANDBOX_MOCK;

  async createOrder(req: CreateOrderRequest): Promise<CreateOrderResult> {
    if (process.env.LIVE_PAYMENTS_ENABLED === 'true') {
      throw new ForbiddenException({
        code: 'LIVE_PAYMENTS_BLOCKED_ON_SANDBOX',
        message: 'SandboxMockPaymentProvider cannot process live real-money payments.',
      });
    }

    const orderId = `order_sbx_${randomBytes(6).toString('hex')}`;
    const rupees = (req.amountPaise / 100).toFixed(2);
    return {
      provider: this.name,
      providerOrderId: orderId,
      amountPaise: req.amountPaise,
      currency: 'INR',
      // Illustrative sandbox-only UPI intent URI (no real VPA)
      upiIntentUri: `upi://pay?pa=sandbox@borrowly.test&pn=BorrowlySandbox&am=${rupees}&cu=INR&tr=${orderId}`,
      isSandbox: true,
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean {
    return verifyHmacSha256Hex(rawBody, signature, secret);
  }

  async createRefund(req: CreateRefundRequest): Promise<CreateRefundResult> {
    return {
      providerRefundId: `rfnd_sbx_${randomBytes(6).toString('hex')}`,
      status: 'INITIATED',
      isSandbox: true,
    };
  }
}
