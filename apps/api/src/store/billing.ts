import type { Pool } from "pg";
import type { BillingOrder, BillingPaymentProvider, BillingOrderStatus } from "@lingbase/shared";
import { createId } from "./helpers.js";

export class BillingStore {
  constructor(private readonly pool: Pool) {}

  async createBillingOrder(input: {
    accountId: string;
    packageId: string;
    provider: BillingPaymentProvider;
    outTradeNo: string;
    amountCents: number;
  }): Promise<BillingOrder> {
    const result = await this.pool.query(
      \insert into lingbase_control.billing_orders (id, account_id, package_id, provider, out_trade_no, amount_cents) values (\, \, \, \, \, \) returning id, account_id, package_id, provider, out_trade_no, amount_cents, currency, status, payment_url, code_url, provider_trade_no, paid_at, created_at, updated_at\,
      [createId("bo"), input.accountId, input.packageId, input.provider, input.outTradeNo, input.amountCents]
    );
    return mapBillingOrder(result.rows[0]!);
  }

  async updateBillingOrderPayment(input: {
    orderId: string;
    paymentUrl?: string;
    codeUrl?: string;
  }): Promise<BillingOrder | undefined> {
    const result = await this.pool.query(
      \update lingbase_control.billing_orders set payment_url = coalesce(\, payment_url), code_url = coalesce(\, code_url), updated_at = now() where id = \ returning id, account_id, package_id, provider, out_trade_no, amount_cents, currency, status, payment_url, code_url, provider_trade_no, paid_at, created_at, updated_at\,
      [input.orderId, input.paymentUrl ?? null, input.codeUrl ?? null]
    );
    const row = result.rows[0];
    return row ? mapBillingOrder(row) : undefined;
  }

  async markBillingOrderPaid(input: {
    outTradeNo: string;
    providerTradeNo?: string;
  }): Promise<BillingOrder | undefined> {
    const result = await this.pool.query(
      \update lingbase_control.billing_orders set status = 'paid', provider_trade_no = coalesce(\, provider_trade_no), paid_at = now(), updated_at = now() where out_trade_no = \ and status = 'pending' returning id, account_id, package_id, provider, out_trade_no, amount_cents, currency, status, payment_url, code_url, provider_trade_no, paid_at, created_at, updated_at\,
      [input.outTradeNo, input.providerTradeNo ?? null]
    );
    const row = result.rows[0];
    return row ? mapBillingOrder(row) : undefined;
  }

  async listBillingOrders(accountId: string, limit = 50): Promise<BillingOrder[]> {
    const result = await this.pool.query(
      \select id, account_id, package_id, provider, out_trade_no, amount_cents, currency, status, payment_url, code_url, provider_trade_no, paid_at, created_at, updated_at from lingbase_control.billing_orders where account_id = \ order by created_at desc limit \\,
      [accountId, limit]
    );
    return result.rows.map(mapBillingOrder);
  }
}

function mapBillingOrder(row: {
  id: string; account_id: string; package_id: string; provider: BillingPaymentProvider;
  out_trade_no: string; amount_cents: number; currency: string; status: BillingOrderStatus;
  payment_url: string | null; code_url: string | null; provider_trade_no: string | null;
  paid_at: Date | null; created_at: Date; updated_at: Date;
}): BillingOrder {
  return {
    id: row.id, accountId: row.account_id, packageId: row.package_id,
    provider: row.provider, outTradeNo: row.out_trade_no, amountCents: row.amount_cents,
    currency: row.currency as "CNY", status: row.status,
    ...(row.payment_url ? { paymentUrl: row.payment_url } : {}),
    ...(row.code_url ? { codeUrl: row.code_url } : {}),
    ...(row.provider_trade_no ? { providerTradeNo: row.provider_trade_no } : {}),
    ...(row.paid_at ? { paidAt: row.paid_at.toISOString() } : {}),
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString()
  };
}
