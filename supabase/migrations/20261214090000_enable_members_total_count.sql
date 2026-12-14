-- MEM-04 (LBC-27, owner request 14 Dec 2026): numbered pages under the member list ("Showing 1 to 10 of 41
-- entries", 10, 20 or 30 per page, Previous 1 2 3 Next).
-- Source: docs/prd.md MEM-04; docs/system-design.md "GraphQL API".
--
-- pg_graphql 1.6.1 already offers what this needs, so no function changes:
--   * totalCount on every Members connection, listMembers included, once the members table enables it. It counts
--     the rows of the same query (search, filters and the caller's RLS), never rows the caller cannot read.
--   * offset on listMembers ("skip n rows"), combined with first and the fixed orderBy lastName, firstName (pg_graphql
--     adds the primary key), so page N is first = size, offset = (N - 1) * size, with a total order.
-- pg_graphql itself refuses a negative first or offset, and caps first at its default maximum of 30 rows. The page
-- sizes 10, 20 and 30 are a frontend choice within that cap (see the system design).
--
-- The description moves inside the directive: with a @graphql comment, pg_graphql takes the description from there.

comment on table public.members is e'@graphql({"totalCount": {"enabled": true}, "description": "Members and visitors in one table (MEM-01, MEM-02). Records of people under the age of majority are visible only to super admin, pastor, and, for the minors of a children''s ministry department, the secretary and the head of that department. Archived instead of deleted (MEM-05). totalCount counts only the rows the caller may read."})';
