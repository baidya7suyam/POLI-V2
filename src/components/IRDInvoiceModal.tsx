import React from 'react';
import {Printer, X} from 'lucide-react';
import {IRDInvoice, RolePermission, StudioProfile} from '../types';
import {formatNpr} from '../data/studioData';

interface IRDInvoiceModalProps {
  invoice: IRDInvoice;
  studio: StudioProfile;
  permission: RolePermission;
  onClose: () => void;
  onPrint: (invoiceId: string) => void;
  onVoid?: (invoiceId: string) => void;
}

export const IRDInvoiceModal: React.FC<IRDInvoiceModalProps> = ({
  invoice,
  studio,
  permission,
  onClose,
  onPrint,
  onVoid,
}) => {
  const handlePrint = () => {
    onPrint(invoice.id);
    window.setTimeout(() => {
      window.print();
    }, 100);
  };

  const isCopy = invoice.printCount > 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#230418]/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="IRD Nepal Tax Invoice"
    >
      <div
        className="animate-sheet-up flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[#EFE6EC] px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#230418]">
              IRD Tax Invoice
            </h2>
            <p className="font-mono text-xs text-[#7A5C6E] tabular-nums">
              {invoice.invoiceNumber} ·{' '}
              {isCopy ? `Copy #${invoice.printCount} (Reprinted)` : 'Original Tax Invoice'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 font-sans text-xs text-[#230418]">
          {/* Formal IRD Nepal header */}
          <div className="border-b border-dashed border-[#D8C8D2] pb-4 text-center">
            <p className="font-display text-lg font-extrabold text-[#230418]">{studio.name}</p>
            <p className="mt-0.5 text-[#5E3A50]">
              {studio.address}, {studio.city} · Tel: {studio.phone}
            </p>
            <p className="mt-1 font-mono text-xs font-bold text-[#230418] tabular-nums">
              PAN: {invoice.sellerPan}
            </p>
            <p className="mt-1.5 font-display text-xs font-bold tracking-wide text-[#D91B60]">
              {invoice.status === 'voided'
                ? 'VOIDED TAX INVOICE'
                : isCopy
                  ? `TAX INVOICE — COPY OF ORIGINAL (#${invoice.printCount})`
                  : 'TAX INVOICE'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 border-b border-dashed border-[#D8C8D2] py-3 text-[11px]">
            <div>
              <p className="text-[#7A5C6E]">Invoice No.</p>
              <p className="font-mono font-semibold tabular-nums">{invoice.invoiceNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-[#7A5C6E]">Date / Time</p>
              <p className="font-mono tabular-nums">
                {new Date(invoice.issuedAt).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <div>
              <p className="text-[#7A5C6E]">Buyer</p>
              <p className="font-semibold">{invoice.customerName}</p>
            </div>
            <div className="text-right">
              <p className="text-[#7A5C6E]">Buyer PAN</p>
              <p className="font-mono tabular-nums">{invoice.buyerPan || '—'}</p>
            </div>
          </div>

          <table className="mt-3 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E7DCE3] text-left text-[11px] text-[#7A5C6E]">
                <th className="py-1.5 font-medium">Particulars</th>
                <th className="py-1.5 text-center font-medium">Qty</th>
                <th className="py-1.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EEF2]">
              {invoice.lines.map((line) => (
                <tr key={line.id}>
                  <td className="py-2 font-medium">{line.name}</td>
                  <td className="py-2 text-center font-mono tabular-nums">{line.qty}</td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {formatNpr(line.lineTotalNpr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="mt-3 space-y-1.5 border-t border-dashed border-[#D8C8D2] pt-3">
            <div className="flex justify-between text-[#5E3A50]">
              <dt>Gross amount</dt>
              <dd className="font-mono tabular-nums">{formatNpr(invoice.grossSubtotalNpr)}</dd>
            </div>
            {invoice.discountNpr > 0 && (
              <div className="flex justify-between text-[#B5134D]">
                <dt>
                  Discount (
                  {invoice.discountMode === 'percent'
                    ? `${invoice.discountInput}%`
                    : formatNpr(invoice.discountInput)}
                  )
                </dt>
                <dd className="font-mono tabular-nums">− {formatNpr(invoice.discountNpr)}</dd>
              </div>
            )}
            <div className="flex justify-between text-[#5E3A50]">
              <dt>Taxable amount</dt>
              <dd className="font-mono tabular-nums">{formatNpr(invoice.taxableAmountNpr)}</dd>
            </div>
            <div className="flex justify-between text-[#5E3A50]">
              <dt>VAT @ 13%</dt>
              <dd className="font-mono tabular-nums">{formatNpr(invoice.vatAmountNpr)}</dd>
            </div>
            <div className="flex justify-between pt-1.5 text-sm font-extrabold text-[#230418]">
              <dt>Grand total</dt>
              <dd className="font-mono tabular-nums">{formatNpr(invoice.grandTotalNpr)}</dd>
            </div>
            {invoice.advanceDeductedNpr > 0 && (
              <div className="flex justify-between font-medium text-[#3A7A28]">
                <dt>Less eSewa advance</dt>
                <dd className="font-mono tabular-nums">
                  − {formatNpr(invoice.advanceDeductedNpr)}
                </dd>
              </div>
            )}
            <div className="flex justify-between font-semibold text-[#230418]">
              <dt>Paid via {invoice.paymentMethod}</dt>
              <dd className="font-mono tabular-nums">
                {formatNpr(invoice.netPaidAtCheckoutNpr)}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-center text-[11px] text-[#7A5C6E]">
            Thank you for visiting {studio.name}. Recorded in IRD billing audit log.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t border-[#EFE6EC] px-6 py-4">
          <button
            type="button"
            onClick={handlePrint}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#230418] text-xs font-semibold text-white hover:bg-[#3B0C2A] cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>{isCopy ? `Reprint copy #${invoice.printCount + 1}` : 'Print / Save PDF'}</span>
          </button>
          {permission.canVoidInvoice && invoice.status === 'active' && onVoid && (
            <button
              type="button"
              onClick={() => onVoid(invoice.id)}
              className="min-h-[44px] rounded-xl border border-[#EBC7D6] px-4 text-xs font-semibold text-[#B5134D] hover:bg-[#FFF5F9] cursor-pointer"
            >
              Void
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
