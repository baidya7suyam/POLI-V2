import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const quotaRequestStatusEnum = pgEnum('quota_request_status', [
  'pending',
  'approved',
  'rejected',
]);

export const smsMessageStatusEnum = pgEnum('sms_message_status', [
  'queued',
  'pending',
  'processed',
  'sent',
  'delivered',
  'failed',
]);

export const smsEncodingEnum = pgEnum('sms_encoding', ['gsm7', 'unicode']);

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  instanceName: text('instance_name').notNull().unique(),
  plan: text('plan').notNull().default('free'),
  messagesUsed: integer('messages_used').notNull().default(0),
  messageLimit: integer('message_limit').notNull().default(100),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const quotaRequests = pgTable('quota_requests', {
  id: serial('id').primaryKey(),
  customerId: integer('customer_id')
    .notNull()
    .references(() => customers.id, { onDelete: 'cascade' }),
  requestedAmount: integer('requested_amount').notNull(),
  reason: text('reason').notNull(),
  status: quotaRequestStatusEnum('status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const whatsappMessages = pgTable('whatsapp_messages', {
  id: serial('id').primaryKey(),
  customerId: integer('customer_id')
    .notNull()
    .references(() => customers.id, { onDelete: 'cascade' }),
  recipient: text('recipient').notNull(),
  body: text('body').notNull(),
  providerStatus: integer('provider_status'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const baileysAuthState = pgTable(
  'baileys_auth_state',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    keyId: text('key_id').notNull(),
    dataJson: text('data_json').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('baileys_auth_customer_key_idx').on(table.customerId, table.keyId),
  ],
);

export const smsGateways = pgTable('sms_gateways', {
  id: serial('id').primaryKey(),
  customerId: integer('customer_id')
    .notNull()
    .unique()
    .references(() => customers.id, { onDelete: 'cascade' }),
  baseUrl: text('base_url').notNull().default('https://api.sms-gate.app/3rdparty/v1'),
  usernameEncrypted: text('username_encrypted').notNull(),
  passwordEncrypted: text('password_encrypted').notNull(),
  usernameHint: text('username_hint').notNull().default(''),
  webhookSigningKeyEncrypted: text('webhook_signing_key_encrypted'),
  jwtAccessTokenEncrypted: text('jwt_access_token_encrypted'),
  jwtRefreshTokenEncrypted: text('jwt_refresh_token_encrypted'),
  jwtExpiresAt: timestamp('jwt_expires_at'),
  dailyLimit: integer('daily_limit').notNull().default(100),
  connected: boolean('connected').notNull().default(false),
  lastSentAt: timestamp('last_sent_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const smsMessages = pgTable('sms_messages', {
  id: serial('id').primaryKey(),
  customerId: integer('customer_id')
    .notNull()
    .references(() => customers.id, { onDelete: 'cascade' }),
  recipient: text('recipient').notNull(),
  body: text('body').notNull(),
  encoding: smsEncodingEnum('encoding').notNull().default('gsm7'),
  parts: integer('parts').notNull().default(1),
  status: smsMessageStatusEnum('status').notNull().default('queued'),
  providerMessageId: text('provider_message_id'),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  attempts: integer('attempts').notNull().default(0),
  nextAttemptAt: timestamp('next_attempt_at').defaultNow().notNull(),
  error: text('error'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const smsOptOuts = pgTable(
  'sms_opt_outs',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    phone: text('phone').notNull(),
    reason: text('reason').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sms_opt_outs_customer_phone_idx').on(table.customerId, table.phone),
  ],
);

export const customersRelations = relations(customers, ({ many, one }) => ({
  quotaRequests: many(quotaRequests),
  whatsappMessages: many(whatsappMessages),
  baileysAuthState: many(baileysAuthState),
  smsGateway: one(smsGateways, {
    fields: [customers.id],
    references: [smsGateways.customerId],
  }),
  smsMessages: many(smsMessages),
  smsOptOuts: many(smsOptOuts),
}));

export const quotaRequestsRelations = relations(quotaRequests, ({ one }) => ({
  customer: one(customers, {
    fields: [quotaRequests.customerId],
    references: [customers.id],
  }),
}));

export const whatsappMessagesRelations = relations(whatsappMessages, ({ one }) => ({
  customer: one(customers, {
    fields: [whatsappMessages.customerId],
    references: [customers.id],
  }),
}));

export const baileysAuthStateRelations = relations(baileysAuthState, ({ one }) => ({
  customer: one(customers, {
    fields: [baileysAuthState.customerId],
    references: [customers.id],
  }),
}));

export const smsGatewaysRelations = relations(smsGateways, ({ one }) => ({
  customer: one(customers, {
    fields: [smsGateways.customerId],
    references: [customers.id],
  }),
}));

export const smsMessagesRelations = relations(smsMessages, ({ one }) => ({
  customer: one(customers, {
    fields: [smsMessages.customerId],
    references: [customers.id],
  }),
}));

export const smsOptOutsRelations = relations(smsOptOuts, ({ one }) => ({
  customer: one(customers, {
    fields: [smsOptOuts.customerId],
    references: [customers.id],
  }),
}));

export type CustomerRow = typeof customers.$inferSelect;
export type QuotaRequestRow = typeof quotaRequests.$inferSelect;
export type WhatsappMessageRow = typeof whatsappMessages.$inferSelect;
export type SmsGatewayRow = typeof smsGateways.$inferSelect;
export type SmsMessageRow = typeof smsMessages.$inferSelect;
export type SmsOptOutRow = typeof smsOptOuts.$inferSelect;
