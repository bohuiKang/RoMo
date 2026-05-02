import { Input } from "@/components/ui/Input";
import { FormField } from "@/components/ui/FormField";

type PlanBasicInfoFormProps = {
  name: string;
  startDate: string;
  endDate: string;
  planType?: string | null;
  startDateError?: string;
  endDateError?: string;
  onNameChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
};

export function PlanBasicInfoForm({
  name,
  startDate,
  endDate,
  planType,
  startDateError,
  endDateError,
  onNameChange,
  onStartDateChange,
  onEndDateChange,
}: PlanBasicInfoFormProps) {
  const isDaily = planType === "daily";
  const isClub = planType === "club";

  function handleDailyDateChange(value: string) {
    onStartDateChange(value);
    onEndDateChange(value);
  }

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

      {isDaily ? (
        <FormField label="약속 날짜" htmlFor="plan-date" error={startDateError}>
          <Input
            id="plan-date"
            type="date"
            value={startDate}
            onChange={(e) => handleDailyDateChange(e.target.value)}
          />
        </FormField>
      ) : isClub ? (
        <FormField label="시작일" htmlFor="start-date" error={startDateError}>
          <Input
            id="start-date"
            type="date"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
          />
        </FormField>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3 min-w-0">
          <FormField label="시작일" htmlFor="start-date" className="min-w-0" error={startDateError}>
            <Input
              id="start-date"
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
            />
          </FormField>
          <FormField label="종료일" htmlFor="end-date" className="min-w-0" error={endDateError}>
            <Input
              id="end-date"
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              min={startDate}
            />
          </FormField>
        </div>
      )}
    </div>
  );
}
