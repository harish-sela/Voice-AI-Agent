import { Injectable, Inject } from '@nestjs/common';
import Redis from 'ioredis';

/**
 * Simple caching layer for wrapping async functions
 * Useful for expensive database queries or external API calls
 */
@Injectable()
export class CachingService {
  constructor(@Inject('REDIS_CLIENT') private redis: Redis) {}

  /**
   * Get or execute and cache result
   * @param key - Redis key
   * @param fn - Async function to execute if not cached
   * @param ttl - Time to live in seconds
   */
  async getOrExecute<T>(key: string, fn: () => Promise<T>, ttl: number = 3600): Promise<T> {
    // Try to get from cache
    const cached = await this.redis.get(key);
    if (cached) {
      return JSON.parse(cached) as T;
    }

    // Execute function and cache result
    const result = await fn();
    await this.redis.setex(key, ttl, JSON.stringify(result));
    return result;
  }

  /**
   * Cache a primitive value with TTL
   */
  async set<T>(key: string, value: T, ttl: number = 3600): Promise<void> {
    await this.redis.setex(key, ttl, JSON.stringify(value));
  }

  /**
   * Get a cached value
   */
  async get<T>(key: string): Promise<T | null> {
    const data = await this.redis.get(key);
    return data ? (JSON.parse(data) as T) : null;
  }

  /**
   * Delete a cached value
   */
  async delete(key: string): Promise<void> {
    await this.redis.del(key);
  }

  /**
   * Check if key exists in cache
   */
  async exists(key: string): Promise<boolean> {
    const exists = await this.redis.exists(key);
    return exists === 1;
  }

  /**
   * Increment a counter
   */
  async increment(key: string, ttl?: number): Promise<number> {
    const val = await this.redis.incr(key);
    if (ttl) {
      await this.redis.expire(key, ttl);
    }
    return val;
  }

  /**
   * Decrement a counter
   */
  async decrement(key: string): Promise<number> {
    return this.redis.decr(key);
  }

  /**
   * Add item to set
   */
  async addToSet(key: string, ...members: string[]): Promise<number> {
    return this.redis.sadd(key, ...members);
  }

  /**
   * Get all members of a set
   */
  async getSet(key: string): Promise<string[]> {
    return this.redis.smembers(key);
  }

  /**
   * Remove item from set
   */
  async removeFromSet(key: string, member: string): Promise<number> {
    return this.redis.srem(key, member);
  }

  /**
   * Check if member exists in set
   */
  async isInSet(key: string, member: string): Promise<boolean> {
    const exists = await this.redis.sismember(key, member);
    return exists === 1;
  }

  /**
   * Get remaining TTL
   */
  async getRemainingTTL(key: string): Promise<number> {
    return this.redis.ttl(key);
  }

  /**
   * Extend TTL
   */
  async extendTTL(key: string, ttl: number): Promise<void> {
    await this.redis.expire(key, ttl);
  }
}
