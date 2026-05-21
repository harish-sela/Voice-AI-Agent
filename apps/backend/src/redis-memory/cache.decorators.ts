import { Inject } from '@nestjs/common';
import Redis from 'ioredis';

/**
 * Decorator to cache async method results
 * Usage: @Cacheable('cache_key', 3600)
 * where 3600 is the TTL in seconds
 */
export function Cacheable(keyPrefix: string, ttl: number = 3600) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const redis: Redis = (this as any).redis;
      if (!redis) {
        console.warn('Redis client not available, executing without cache');
        return originalMethod.apply(this, args);
      }

      // Generate cache key from prefix and first argument (usually ID)
      const cacheKey = `${keyPrefix}:${args[0] || 'all'}`;

      try {
        // Try to get from cache
        const cached = await redis.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      } catch (e) {
        console.error('Cache get error:', e);
      }

      // Execute original method
      const result = await originalMethod.apply(this, args);

      // Cache the result
      try {
        await redis.setex(cacheKey, ttl, JSON.stringify(result));
      } catch (e) {
        console.error('Cache set error:', e);
      }

      return result;
    };

    return descriptor;
  };
}

/**
 * Decorator to invalidate cache on method execution
 * Usage: @InvalidateCache('cache_key')
 */
export function InvalidateCache(keyPrefix: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const result = await originalMethod.apply(this, args);
      
      const redis: Redis = (this as any).redis;
      if (redis) {
        const cacheKey = `${keyPrefix}:${args[0] || 'all'}`;
        try {
          await redis.del(cacheKey);
        } catch (e) {
          console.error('Cache invalidation error:', e);
        }
      }

      return result;
    };

    return descriptor;
  };
}
