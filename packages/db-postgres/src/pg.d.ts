// Type declarations for pg (node-postgres)
declare module 'pg' {
  export interface PoolConfig {
    connectionString?: string;
    max?: number;
    idleTimeoutMillis?: number;
    connectionTimeoutMillis?: number;
  }

  export interface QueryResult<RowType = any> {
    command: string;
    rowCount: number;
    oid: number;
    rows: RowType[];
    fields: FieldDef[];
  }

  export interface FieldDef {
    name: string;
    tableID: number;
    columnID: number;
    dataTypeID: number;
    dataTypeSize: number;
    dataTypeModifier: number;
    format: string;
  }

  export class Pool {
    constructor(config?: PoolConfig | string);
    query(text: string, values?: any[]): Promise<QueryResult>;
    end(): Promise<void>;
    on(event: 'error', listener: (err: Error, client: any) => void): this;
    connect(): Promise<PoolClient>;
  }

  export interface PoolClient {
    query(text: string, values?: any[]): Promise<QueryResult>;
    release(): void;
  }

  export default Pool;
}