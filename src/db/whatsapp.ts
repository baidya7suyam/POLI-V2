import { desc, eq, lt, and, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { customers, quotaRequests, whatsappMessages } from './schema.ts';

function deriveInstanceName(uid: string): string {
  const safe = uid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'studio';
  return `poli_${safe}`;
}

export async function getOrCreateCustomer(
  uid: string,
  email: string,
  displayName = '',
) {
  const defaultInstance = deriveInstanceName(uid);
  try {
    const [row] = await db
      .insert(customers)
      .values({
        uid,
        email,
        displayName,
        instanceName: defaultInstance,
        plan: 'free',
        messagesUsed: 0,
        messageLimit: 100,
      })
      .onConflictDoUpdate({
        target: customers.uid,
        set: {
          email,
          displayName: displayName || sql`${customers.displayName}`,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database customer upsert failed:', error);
    throw new Error('Failed to load customer quota record.', { cause: error });
  }
}

export async function incrementCustomerMessagesUsed(customerId: number) {
  try {
    const [updated] = await db
      .update(customers)
      .set({
        messagesUsed: sql`${customers.messagesUsed} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(customers.id, customerId),
          lt(customers.messagesUsed, customers.messageLimit),
        ),
      )
      .returning();

    if (updated) {
      return updated;
    }

    // Fallback increment in case an external race pushed used === limit after a successful send
    const [fallback] = await db
      .update(customers)
      .set({
        messagesUsed: sql`${customers.messagesUsed} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, customerId))
      .returning();
    return fallback;
  } catch (error) {
    console.error('Database quota increment failed:', error);
    throw new Error('Failed to update message usage count.', { cause: error });
  }
}

export async function logWhatsappMessage(
  customerId: number,
  recipient: string,
  body: string,
  providerStatus: number,
) {
  try {
    const [row] = await db
      .insert(whatsappMessages)
      .values({
        customerId,
        recipient,
        body,
        providerStatus,
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database message log insert failed:', error);
    throw new Error('Failed to record sent WhatsApp message.', { cause: error });
  }
}

export async function getRecentMessagesForCustomer(customerId: number, limit = 15) {
  try {
    return await db
      .select({
        id: whatsappMessages.id,
        recipient: whatsappMessages.recipient,
        body: whatsappMessages.body,
        providerStatus: whatsappMessages.providerStatus,
        createdAt: whatsappMessages.createdAt,
      })
      .from(whatsappMessages)
      .where(eq(whatsappMessages.customerId, customerId))
      .orderBy(desc(whatsappMessages.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Database message history query failed:', error);
    throw new Error('Failed to load recent WhatsApp messages.', { cause: error });
  }
}

export async function createQuotaRequest(
  customerId: number,
  requestedAmount: number,
  reason: string,
) {
  try {
    const [row] = await db
      .insert(quotaRequests)
      .values({
        customerId,
        requestedAmount,
        reason,
        status: 'pending',
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database quota request insert failed:', error);
    throw new Error('Failed to submit quota request.', { cause: error });
  }
}

export async function getQuotaRequestsForCustomer(customerId: number, limit = 20) {
  try {
    return await db
      .select({
        id: quotaRequests.id,
        customerId: quotaRequests.customerId,
        requestedAmount: quotaRequests.requestedAmount,
        reason: quotaRequests.reason,
        status: quotaRequests.status,
        createdAt: quotaRequests.createdAt,
      })
      .from(quotaRequests)
      .where(eq(quotaRequests.customerId, customerId))
      .orderBy(desc(quotaRequests.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Database quota requests query failed:', error);
    throw new Error('Failed to load quota requests.', { cause: error });
  }
}
