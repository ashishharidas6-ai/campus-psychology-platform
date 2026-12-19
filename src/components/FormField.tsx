import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface FormFieldProps {
  label: string;
  id: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  id,
  error,
  required = false,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1 mb-4", className)}>
      <Label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-amber-500 ml-1" aria-label="required">*</span>}
      </Label>
      <div className="relative">{children}</div>
      {error && (
        <p className="text-sm text-amber-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}