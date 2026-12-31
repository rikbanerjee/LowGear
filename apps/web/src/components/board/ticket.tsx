import { clockTime, formatCents, formatPhone, type OrderCard } from "@lowgear/ordering";

/** Only shows on paper. Sized for an 80 mm receipt printer, and fine on a full page. */
export function Ticket({
  order,
  name,
  timeZone,
}: {
  order: OrderCard;
  name: string;
  timeZone: string;
}) {
  const due = order.ready_estimate ?? order.pickup_time;
  return (
    <div className="ticket" aria-hidden>
      <p>{name}</p>
      <p style={{ fontSize: "24pt", fontWeight: 800, lineHeight: 1.1 }}>
        No. {order.number} {order.name}
      </p>
      <p>
        Ordered {clockTime(order.created_at, timeZone)}
        {due && `, for ${clockTime(due, timeZone)}`}
      </p>
      <hr />
      {order.items.map((i, n) => (
        <div key={n} style={{ margin: "6pt 0", breakInside: "avoid" }}>
          <p style={{ fontSize: "16pt", fontWeight: 800 }}>
            {i.qty} {i.name}
          </p>
          {i.modifiers.length > 0 && <p>{i.modifiers.map((m) => m.name).join(", ")}</p>}
          {i.notes && <p>“{i.notes}”</p>}
        </div>
      ))}
      {order.notes && <p style={{ border: "2px solid #000", padding: "4pt" }}>“{order.notes}”</p>}
      <hr />
      <p>Food {formatCents(order.subtotal_cents, order.currency)}</p>
      <p>Tax {formatCents(order.tax_cents, order.currency)}</p>
      <p style={{ fontSize: "16pt", fontWeight: 800 }}>
        {order.status === "completed" ? "Paid" : "To pay"}{" "}
        {formatCents(order.total_cents, order.currency)}
      </p>
      {order.phone && <p>{formatPhone(order.phone)}</p>}
    </div>
  );
}
