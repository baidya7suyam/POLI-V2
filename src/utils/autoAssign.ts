import {Appointment, ServiceCategory, StaffMember} from '../types';

export interface AutoAssignResult {
  staff: StaffMember;
  sessionCountToday: number;
  reason: string;
  isConflictFallback: boolean;
}

/**
 * Deterministic salon-first auto-assignment algorithm:
 * 1. Filter active staff with the required skill for the service category.
 * 2. Filter out staff already booked at the same dateISO + timeSlot (excluding cancelled).
 * 3. Pick the staff member with the lowest session count on dateISO (equal sessions per day).
 * 4. Tie-break deterministically by staff order.
 */
export function autoAssignStaff(
  category: ServiceCategory,
  dateISO: string,
  timeSlot: string,
  staffList: StaffMember[],
  appointments: Appointment[]
): AutoAssignResult {
  const activeStaff = staffList.filter((s) => !s.offToday);
  const skilled = activeStaff.filter((s) => s.skills.includes(category));
  const pool = skilled.length > 0 ? skilled : activeStaff;

  const activeBookingsForDay = appointments.filter(
    (a) => a.dateISO === dateISO && a.status !== 'cancelled'
  );

  const loadMap = new Map<string, number>();
  for (const s of pool) {
    loadMap.set(
      s.id,
      activeBookingsForDay.filter((a) => a.assignedStaffId === s.id).length
    );
  }

  const available = pool.filter(
    (s) =>
      !activeBookingsForDay.some(
        (a) => a.assignedStaffId === s.id && a.timeSlot === timeSlot
      )
  );

  const candidates = available.length > 0 ? available : pool;
  const sorted = [...candidates].sort(
    (a, b) => (loadMap.get(a.id) ?? 0) - (loadMap.get(b.id) ?? 0)
  );

  const chosen = sorted[0];
  const sessionCountToday = loadMap.get(chosen.id) ?? 0;
  const isConflictFallback = available.length === 0;

  const reason = isConflictFallback
    ? `All ${category.replace('_', ' ')} staff busy at ${timeSlot} — lowest load (${sessionCountToday} today)`
    : `Skill match (${category.replace('_', ' ')}) · Free at ${timeSlot} · Lowest load (${sessionCountToday} today)`;

  return {
    staff: chosen,
    sessionCountToday,
    reason,
    isConflictFallback,
  };
}
