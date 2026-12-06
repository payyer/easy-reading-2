import { matchPath } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { isBookPath, isReadPath, paths, routePatterns } from '@/lib/paths';

describe('paths', () => {
  it('builds URLs that match their route patterns', () => {
    expect(matchPath(routePatterns.book, paths.book('alice'))?.params).toEqual({
      slug: 'alice',
    });
    expect(matchPath(routePatterns.read, paths.read('c1'))?.params).toEqual({
      id: 'c1',
    });
    expect(
      matchPath(routePatterns.adminArea, paths.adminQuality),
    ).not.toBeNull();
    expect(
      matchPath(routePatterns.adminArea, paths.adminBook('b1')),
    ).not.toBeNull();
  });
  it('keeps the exact URLs the app has always produced', () => {
    expect(paths.bookAtLevel('alice', 'BEGINNER')).toBe(
      '/books/alice?level=beginner',
    );
    expect(paths.login()).toBe('/login');
    expect(paths.login('/books/alice')).toBe(
      '/login?returnTo=%2Fbooks%2Falice',
    );
    expect(paths.homeSection('demo')).toBe('/#demo');
    expect(isReadPath(paths.read('c1'))).toBe(true);
    expect(isBookPath(paths.book('alice'))).toBe(true);
    expect(isBookPath(paths.books)).toBe(false);
  });
});
