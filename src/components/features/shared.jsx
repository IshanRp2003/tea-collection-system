import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
} from "@/components/ui/table";
export function FeatureField({ id, label, children, ...props }) {
  return (
    <div className="field">
      <Label htmlFor={id}>{label}</Label>
      {children || <Input id={id} {...props} />}
    </div>
  );
}
export function FeatureStatus({ loading, error }) {
  if (error)
    return (
      <div role="alert" className="error-banner">
        Unable to load these records. Check your connection and try again. If
        the problem continues, contact your factory administrator.
      </div>
    );
  return loading ? (
    <p role="status" className="feature-loading">
      Loading records…
    </p>
  ) : null;
}
export function FeatureTable({ headings, children }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {headings.map((h) => (
            <TableHead key={h}>{h}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}
export function Summary({ items }) {
  return (
    <div className="finance-metrics">
      {items.map(([label, value]) => (
        <Card key={label}>
          <CardContent>
            <span>{label}</span>
            <strong>{value}</strong>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
