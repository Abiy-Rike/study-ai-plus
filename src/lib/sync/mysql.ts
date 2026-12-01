import mysql from 'mysql2/promise';
const runtime = globalThis as typeof globalThis & {studyaiMysql?: mysql.Pool; studyaiSchema?: Promise<void>};
export function syncPool() {
  if (!process.env.MYSQL_PASSWORD) throw new Error('Database sync is not configured.');
  return runtime.studyaiMysql ||= mysql.createPool({host:process.env.MYSQL_HOST || '127.0.0.1',port:Number(process.env.MYSQL_PORT || 3306),user:process.env.MYSQL_USER,database:process.env.MYSQL_DATABASE,password:process.env.MYSQL_PASSWORD,connectionLimit:5,connectTimeout:10000,charset:'utf8mb4',supportBigNumbers:true,bigNumberStrings:false});
}
export async function ensureSyncSchema() {
  if (!runtime.studyaiSchema) runtime.studyaiSchema = (async()=>{
    const pool=syncPool();
    await pool.query(`CREATE TABLE IF NOT EXISTS studyai_sync_users (user_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, revision BIGINT UNSIGNED NOT NULL DEFAULT 0) ENGINE=InnoDB`);
    await pool.query(`CREATE TABLE IF NOT EXISTS studyai_sync_records (user_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, table_name VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, record_id VARCHAR(190) COLLATE utf8mb4_bin NOT NULL, revision BIGINT UNSIGNED NOT NULL, payload LONGTEXT NULL, media_ref CHAR(64) NULL, PRIMARY KEY(user_id,table_name,record_id), KEY sync_revision(user_id,revision)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    await pool.query(`CREATE TABLE IF NOT EXISTS studyai_sync_operations (user_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, op_id VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, PRIMARY KEY(user_id,op_id)) ENGINE=InnoDB`);
    await pool.query(`CREATE TABLE IF NOT EXISTS studyai_sync_conflicts (user_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, op_id VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, table_name VARCHAR(40) NOT NULL, record_id VARCHAR(190) NOT NULL, payload LONGTEXT NULL, created_at VARCHAR(30) NOT NULL, resolved BOOLEAN NOT NULL DEFAULT FALSE, PRIMARY KEY(user_id,op_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  })().catch(error=>{runtime.studyaiSchema=undefined;throw error;});
  await runtime.studyaiSchema;
}
