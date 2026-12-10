import * as React from 'react';
import { db } from './db';
// Dedupe bacaan database dalam SATU permintaan render: layout, halaman, dan helper berbagi hasil yang sama.
// Hanya untuk server component. Di luar render (route handler), fungsi berjalan biasa tanpa cache.
const memo: <F extends (...a: any[]) => any>(f: F) => F = (React as any).cache || ((f: any) => f);

export const getUser = memo((id: string) => db.userById(id));
export const myWorkspaces = memo((uid: string) => db.listWorkspaces(uid));
