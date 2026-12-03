import type { Db } from '../db/database.js';
import type { Order, OrderStatus } from '../domain/order.js';

/** A full row to insert. Status and timestamps are decided by the caller. */
export interface NewOrderRecord {
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListOptions {
  limit: number;
  offset: number;
  status?: OrderStatus;
}

export interface CountOptions {
  status?: OrderStatus;
}

export interface OrderRepository {
  findAll(options: ListOptions): Order[];
  /** Every order matching the filter, by due date then id, without paging. */
  findAllMatching(options?: CountOptions): Order[];
  count(options?: CountOptions): number;
  findById(id: number): Order | undefined;
  create(record: NewOrderRecord): Order;
  updateStatus(id: number, status: OrderStatus, updatedAt: string): Order | undefined;
}

interface OrderRow {
  id: number;
  product_name: string;
  quantity: number;
  status: OrderStatus;
  due_date: string;
  created_at: string;
  updated_at: string;
}

const COLUMNS = 'id, product_name, quantity, status, due_date, created_at, updated_at';

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createOrderRepository(db: Db): OrderRepository {
  const findAllStmt = db.prepare<[number, number], OrderRow>(
    `SELECT ${COLUMNS} FROM orders ORDER BY due_date ASC, id ASC LIMIT ? OFFSET ?`,
  );
  const findAllByStatusStmt = db.prepare<[OrderStatus, number, number], OrderRow>(
    `SELECT ${COLUMNS} FROM orders WHERE status = ? ORDER BY due_date ASC, id ASC LIMIT ? OFFSET ?`,
  );
  const findAllMatchingStmt = db.prepare<[], OrderRow>(
    `SELECT ${COLUMNS} FROM orders ORDER BY due_date ASC, id ASC`,
  );
  const findAllMatchingByStatusStmt = db.prepare<[OrderStatus], OrderRow>(
    `SELECT ${COLUMNS} FROM orders WHERE status = ? ORDER BY due_date ASC, id ASC`,
  );
  const countStmt = db.prepare<[], number>('SELECT COUNT(*) FROM orders').pluck();
  const countByStatusStmt = db
    .prepare<[OrderStatus], number>('SELECT COUNT(*) FROM orders WHERE status = ?')
    .pluck();
  const findByIdStmt = db.prepare<[number], OrderRow>(`SELECT ${COLUMNS} FROM orders WHERE id = ?`);
  const insertStmt = db.prepare<[string, number, OrderStatus, string, string, string], OrderRow>(
    `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     RETURNING ${COLUMNS}`,
  );
  const updateStatusStmt = db.prepare<[OrderStatus, string, number], OrderRow>(
    `UPDATE orders SET status = ?, updated_at = ? WHERE id = ? RETURNING ${COLUMNS}`,
  );

  return {
    findAll({ limit, offset, status }) {
      const rows =
        status === undefined
          ? findAllStmt.all(limit, offset)
          : findAllByStatusStmt.all(status, limit, offset);
      return rows.map(toOrder);
    },

    findAllMatching({ status } = {}) {
      const rows =
        status === undefined
          ? findAllMatchingStmt.all()
          : findAllMatchingByStatusStmt.all(status);
      return rows.map(toOrder);
    },

    count({ status } = {}) {
      const total = status === undefined ? countStmt.get() : countByStatusStmt.get(status);
      return total ?? 0;
    },

    findById(id) {
      const row = findByIdStmt.get(id);
      return row === undefined ? undefined : toOrder(row);
    },

    create(record) {
      const row = insertStmt.get(
        record.productName,
        record.quantity,
        record.status,
        record.dueDate,
        record.createdAt,
        record.updatedAt,
      );
      if (row === undefined) {
        throw new Error('Insert did not return a row');
      }
      return toOrder(row);
    },

    updateStatus(id, status, updatedAt) {
      const row = updateStatusStmt.get(status, updatedAt, id);
      return row === undefined ? undefined : toOrder(row);
    },
  };
}
