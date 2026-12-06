# missing-fk-index

Add an index for the relation key when queries filter or join through it, and check for an existing composite index before adding another. Keep the migration safe for the deployed database.
