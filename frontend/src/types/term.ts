export type TermAgreementRequest = {
  termIds: number[];
};

export type TermResponse = {
  id: number;
  title: string;
  content: string;
  version: string;
  isRequired: boolean;
  createdAt: string;
};
