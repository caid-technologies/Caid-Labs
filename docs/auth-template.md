# Supabase authentication interface

The login, sign-up, sign-up confirmation, forgotten-password, and password-update pages and the four UI primitives are adapted from [Vercel's Next.js with-Supabase example](https://github.com/vercel/next.js/tree/fa8a15d911069cd894f2c4879f83fc437dcea19d/examples/with-supabase), pinned to `fa8a15d911069cd894f2c4879f83fc437dcea19d` on November 4, 2026.

The copied forms retain the example's layout and Supabase SDK calls. Application adaptations:

- Public provider configuration comes from the existing server configuration through `AuthProvider`.
- The existing browser SDK client handles sign-in, email callbacks, refresh, and sign-out. After password login or password update, the server verifies the provider session before the form navigates to `/changes`.
- Sign-up confirmation returns to `/changes`; password recovery returns to `/auth/update-password`. Supabase must allow both destinations. The existing implicit email callback flow remains in use.
- Workspace membership, reviewer roles, and first-owner setup remain owned by the change store. A provider account alone does not grant team access.
- Template color tokens use Tailwind 4, auth pages can scroll independently of the graph viewport, and form inputs include autocomplete hints and alert semantics.

The custom magic-link form, resend timer, and email-error translation were removed. The example's separate SSR session stack is not added alongside the existing session adapter.

## Upstream license

The MIT License (MIT)

Copyright (c) 2025 Vercel, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
