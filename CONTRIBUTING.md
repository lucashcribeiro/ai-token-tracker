# Contributing to Claude Status Line

Contributions are welcome!

## How to Contribute

1. Fork the repository
2. Create a branch (`git checkout -b feature/my-feature`)
3. Make your changes
4. Commit (`git commit -m 'Add my feature'`)
5. Push (`git push origin feature/my-feature`)
6. Open a Pull Request

## Code Style

- Use `const` and `let`, never `var`
- Add comments for complex logic
- Max 100 characters per line

## Testing

Since this tool reads from `stdin`, you can test your changes by piping a JSON file to the script:
```bash
cat examples/sample-input.json | node bin/claude-statusline.js
```

## License

By contributing, you agree that your contributions will be licensed under MIT License.