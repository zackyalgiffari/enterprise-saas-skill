import Redis from 'ioredis';
const redis = new Redis(process.env.REDIS_URL!);

export async function getDashboard(reportId: string, compute: () => Promise<unknown>) {
  const key = 'dashboard:' + reportId;
  const hit = await redis.get(key);
  if (hit) return JSON.parse(hit);
  const value = await compute();
  await redis.set(key, JSON.stringify(value), 'EX', 300);
  return value;
}
