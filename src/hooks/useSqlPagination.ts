import { useState } from 'react';
import { sqlApi, type ExecutePaginatedSqlRequest, type SqlExecutionResult } from '@/lib/api';

interface UseSqlPaginationOptions {
  networkErrorMessage: string;
  requestErrorMessage: string;
  onSuccess?: (result: SqlExecutionResult) => void;
}

interface ExecuteSqlOptions extends ExecutePaginatedSqlRequest {
  clearPrevious?: boolean;
}

function unwrapSqlResult(payload: any): SqlExecutionResult {
  if (payload?.success && payload?.data?.rows) {
    return payload.data;
  }

  return payload;
}

export function useSqlPagination(options: UseSqlPaginationOptions) {
  const [sqlResult, setSqlResult] = useState<SqlExecutionResult | null>(null);
  const [sqlLoading, setSqlLoading] = useState(false);
  const [sqlError, setSqlError] = useState('');
  const [detectedSql, setDetectedSql] = useState<string | null>(null);
  const [sqlTotal, setSqlTotal] = useState(0);
  const [sqlPage, setSqlPage] = useState(1);
  const [sqlPageSize, setSqlPageSize] = useState(10);
  // Remember connection context from the first executeSql call for pagination
  const [sqlRequestBase, setSqlRequestBase] = useState<Omit<ExecutePaginatedSqlRequest, 'sql' | 'page' | 'pageSize'>>({});

  const executeSql = async ({
    clearPrevious = true,
    ...request
  }: ExecuteSqlOptions): Promise<SqlExecutionResult | null> => {
    try {
      setSqlLoading(true);
      setSqlError('');

      if (clearPrevious) {
        setSqlResult(null);
      }

      setSqlPage(request.page ?? 1);
      setSqlPageSize(request.pageSize ?? 10);
      if ((request.page ?? 1) === 1) {
        setSqlTotal(0);
        // Save connection context (workflowId / connectionId) for subsequent page fetches
        const { sql: _sql, page: _page, pageSize: _pageSize, ...base } = request;
        setSqlRequestBase(base);
      }

      const response = await sqlApi.executePaginated(request);
      const resultData = unwrapSqlResult(response.data?.data);
      setSqlResult(resultData);
      if (resultData?.total !== undefined) {
        setSqlTotal(resultData.total);
      }
      options.onSuccess?.(resultData);
      return resultData;
    } catch (err: any) {
      const apiMessage = err?.response?.data?.error?.message;
      const fallbackMessage = err?.response ? options.requestErrorMessage : options.networkErrorMessage;
      setSqlError(apiMessage || fallbackMessage);
      return null;
    } finally {
      setSqlLoading(false);
    }
  };

  const fetchSqlPage = async (page: number, pageSize: number) => {
    if (!detectedSql) return null;

    return executeSql({
      ...sqlRequestBase,
      sql: detectedSql,
      page,
      pageSize,
      clearPrevious: false,
    });
  };

  const resetSqlState = () => {
    setSqlResult(null);
    setSqlError('');
    setDetectedSql(null);
    setSqlLoading(false);
    setSqlTotal(0);
    setSqlPage(1);
    setSqlPageSize(10);
    setSqlRequestBase({});
  };

  return {
    sqlResult,
    sqlLoading,
    sqlError,
    detectedSql,
    sqlTotal,
    sqlPage,
    sqlPageSize,
    setDetectedSql,
    executeSql,
    fetchSqlPage,
    resetSqlState,
  };
}
