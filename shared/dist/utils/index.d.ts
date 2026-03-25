export declare const formatDate: (date: Date | string) => string;
export declare const formatCurrency: (value: number, currency?: string) => string;
export declare const formatNumber: (value: number) => string;
export declare const generateId: () => string;
export declare const debounce: <T extends (...args: any[]) => any>(func: T, wait: number) => ((...args: Parameters<T>) => void);
export declare const sanitizeColumnName: (name: string) => string;
export declare const parseQueryParams: (queryString: string) => Record<string, string>;
export declare const isValidEmail: (email: string) => boolean;
export declare const truncateText: (text: string, maxLength: number) => string;
export declare const capitalizeFirstLetter: (str: string) => string;
//# sourceMappingURL=index.d.ts.map