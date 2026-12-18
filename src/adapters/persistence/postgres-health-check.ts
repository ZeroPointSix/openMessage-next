import type postgres from 'postgres';

export async function checkPostgresHealth(db: ReturnType<typeof postgres>): Promise<boolean> {
  const query = db`SELECT 1`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      query.then(
        () => true,
        () => false,
      ),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => {
          query.cancel();
          resolve(false);
        }, 1000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
