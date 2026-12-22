export function payoutRequestBody(form, selected) {
  return {
    recipientConfirmed: true,
    recipientName: form.recipientName ?? selected?.recipientName ?? '',
    recipientPhone: form.recipientPhone ?? selected?.recipientPhone ?? '',
    payoutNote: form.payoutNote || ''
  };
}
