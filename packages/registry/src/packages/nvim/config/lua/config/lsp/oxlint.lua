vim.lsp.config["oxlint"] = {
    capabilities = {
        textDocument = {
            -- oxlint ignores `run` when the client supports pull diagnostics, and
            -- nvim pulls on every change. Must be vim.NIL, since nil would
            -- be filled in by the default capabilities
            diagnostic = vim.NIL
        }
    },
    settings = {
        run = "onSave"
    }
}
