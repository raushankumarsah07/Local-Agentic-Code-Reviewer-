# Intentional broken Python file to demonstrate tolerant AST error handling
def broken_parser_test(x, y)
    # Missing colon above causes SyntaxError during AST parsing
    if x > y
        return x
    return y
