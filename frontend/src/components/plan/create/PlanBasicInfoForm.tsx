import { Input } from "@/components/ui/Input";
import { FormField } from "@/components/ui/FormField";

type PlanBasicInfoFormProps = {
  name: string;
  startDate: string;
  endDate: string;
  onNameChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
};

export function PlanBasicInfoForm({
  name,
  startDate,
  endDate,
  onNameChange,
  onStartDateChange,
  onEndDateChange,
}: PlanBasicInfoFormProps) {
  return (
    <div className="flex flex-col gap-5">
      <FormField label="방 이름" htmlFor="plan-name">
        <Input
          id="plan-name"
          placeholder="방 이름"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          maxLength={50}
        />
      </FormField>

      <div className="flex gap-3">
        <FormField label="시작일" htmlFor="start-date" className="flex-1">
          <Input
            id="start-date"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
          />
        </FormField>
        <FormField label="종료일" htmlFor="end-date" className="flex-1">
          <Input
            id="end-date"
            type="date"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            min={startDate}
          />
        </FormField>
      </div>
    </div>
  );
}
