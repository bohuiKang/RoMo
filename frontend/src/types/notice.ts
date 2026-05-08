export interface Notice {
  id: number;
  title: string;
  authorNickname: string;
  createdAt: string;
  isFloating: boolean;
}

export interface NoticeDetailResponse extends Notice {
  content: string;
}

export interface NoticeRequest {
  title: string;
  content: string;
  isFloating: boolean;
}

export interface PageResponse<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  size: number;
  number: number;
}
