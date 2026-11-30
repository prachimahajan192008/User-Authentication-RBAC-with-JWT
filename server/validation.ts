export interface ValidationErrorDetail {
  loc: Array<string | number>;
  msg: string;
  type: string;
}

export interface BookCreateInput {
  title: string;
  author: string;
  isbn: string;
  category: string;
  price: number;
  stock: number;
  published_year: number;
  description: string;
}

export type BookUpdateInput = Partial<BookCreateInput>;

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function cleanIsbn(raw: string): string {
  return raw.replace(/[-\s]/g, '');
}

function isValidIsbn(isbn: string): boolean {
  const normalized = cleanIsbn(isbn);
  return /^\d{10}$/.test(normalized) || /^\d{13}$/.test(normalized);
}

export function validateBookCreate(body: unknown): {
  data?: BookCreateInput;
  errors?: ValidationErrorDetail[];
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      errors: [{ loc: ['body'], msg: 'Input must be a valid JSON object', type: 'model_type' }],
    };
  }

  const record = body as Record<string, unknown>;
  const errors: ValidationErrorDetail[] = [];

  if (!isNonEmptyString(record.title) || record.title.trim().length < 2) {
    errors.push({
      loc: ['body', 'title'],
      msg: 'String should have at least 2 characters',
      type: 'string_too_short',
    });
  }

  if (!isNonEmptyString(record.author) || record.author.trim().length < 2) {
    errors.push({
      loc: ['body', 'author'],
      msg: 'String should have at least 2 characters',
      type: 'string_too_short',
    });
  }

  if (!isNonEmptyString(record.isbn) || !isValidIsbn(record.isbn)) {
    errors.push({
      loc: ['body', 'isbn'],
      msg: 'ISBN must be a valid 10- or 13-digit numeric identifier',
      type: 'value_error.isbn',
    });
  }

  if (!isNonEmptyString(record.category)) {
    errors.push({
      loc: ['body', 'category'],
      msg: 'Category is required',
      type: 'missing',
    });
  }

  const price = Number(record.price);
  if (!Number.isFinite(price) || price <= 0) {
    errors.push({
      loc: ['body', 'price'],
      msg: 'Input should be greater than 0',
      type: 'greater_than',
    });
  }

  const stock = record.stock === undefined ? 0 : Number(record.stock);
  if (!Number.isInteger(stock) || stock < 0) {
    errors.push({
      loc: ['body', 'stock'],
      msg: 'Input should be a non-negative integer',
      type: 'greater_than_equal',
    });
  }

  const year = record.published_year === undefined ? 2025 : Number(record.published_year);
  if (!Number.isInteger(year) || year < 1450 || year > 2030) {
    errors.push({
      loc: ['body', 'published_year'],
      msg: 'Published year must be an integer between 1450 and 2030',
      type: 'value_error.year_range',
    });
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    data: {
      title: String(record.title).trim(),
      author: String(record.author).trim(),
      isbn: cleanIsbn(String(record.isbn)),
      category: String(record.category).trim(),
      price: Math.round(price * 100) / 100,
      stock,
      published_year: year,
      description: typeof record.description === 'string' ? record.description.trim() : '',
    },
  };
}

export function validateBookUpdate(body: unknown): {
  data?: BookUpdateInput;
  errors?: ValidationErrorDetail[];
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      errors: [{ loc: ['body'], msg: 'Input must be a valid JSON object', type: 'model_type' }],
    };
  }

  const record = body as Record<string, unknown>;
  const errors: ValidationErrorDetail[] = [];
  const data: BookUpdateInput = {};

  if (record.title !== undefined) {
    if (!isNonEmptyString(record.title) || record.title.trim().length < 2) {
      errors.push({
        loc: ['body', 'title'],
        msg: 'String should have at least 2 characters',
        type: 'string_too_short',
      });
    } else {
      data.title = record.title.trim();
    }
  }

  if (record.author !== undefined) {
    if (!isNonEmptyString(record.author) || record.author.trim().length < 2) {
      errors.push({
        loc: ['body', 'author'],
        msg: 'String should have at least 2 characters',
        type: 'string_too_short',
      });
    } else {
      data.author = record.author.trim();
    }
  }

  if (record.isbn !== undefined) {
    if (!isNonEmptyString(record.isbn) || !isValidIsbn(record.isbn)) {
      errors.push({
        loc: ['body', 'isbn'],
        msg: 'ISBN must be a valid 10- or 13-digit numeric identifier',
        type: 'value_error.isbn',
      });
    } else {
      data.isbn = cleanIsbn(record.isbn);
    }
  }

  if (record.category !== undefined) {
    if (!isNonEmptyString(record.category)) {
      errors.push({
        loc: ['body', 'category'],
        msg: 'Category must be non-empty',
        type: 'string_too_short',
      });
    } else {
      data.category = record.category.trim();
    }
  }

  if (record.price !== undefined) {
    const price = Number(record.price);
    if (!Number.isFinite(price) || price <= 0) {
      errors.push({
        loc: ['body', 'price'],
        msg: 'Input should be greater than 0',
        type: 'greater_than',
      });
    } else {
      data.price = Math.round(price * 100) / 100;
    }
  }

  if (record.stock !== undefined) {
    const stock = Number(record.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      errors.push({
        loc: ['body', 'stock'],
        msg: 'Input should be a non-negative integer',
        type: 'greater_than_equal',
      });
    } else {
      data.stock = stock;
    }
  }

  if (record.published_year !== undefined) {
    const year = Number(record.published_year);
    if (!Number.isInteger(year) || year < 1450 || year > 2030) {
      errors.push({
        loc: ['body', 'published_year'],
        msg: 'Published year must be an integer between 1450 and 2030',
        type: 'value_error.year_range',
      });
    } else {
      data.published_year = year;
    }
  }

  if (record.description !== undefined) {
    data.description = typeof record.description === 'string' ? record.description.trim() : '';
  }

  if (errors.length > 0) {
    return { errors };
  }
  return { data };
}

export function validateUserCredentials(
  body: unknown,
  requireName: boolean
): {
  data?: { email: string; password: string; full_name: string };
  errors?: ValidationErrorDetail[];
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      errors: [{ loc: ['body'], msg: 'Input must be a valid JSON object', type: 'model_type' }],
    };
  }
  const record = body as Record<string, unknown>;
  const errors: ValidationErrorDetail[] = [];

  const email = typeof record.email === 'string' ? record.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push({
      loc: ['body', 'email'],
      msg: 'Value is not a valid email address',
      type: 'value_error.email',
    });
  }

  const password = typeof record.password === 'string' ? record.password : '';
  if (password.length < 8) {
    errors.push({
      loc: ['body', 'password'],
      msg: 'Password must contain at least 8 characters',
      type: 'string_too_short',
    });
  }

  const fullName = typeof record.full_name === 'string' ? record.full_name.trim() : '';
  if (requireName && fullName.length < 2) {
    errors.push({
      loc: ['body', 'full_name'],
      msg: 'Full name must contain at least 2 characters',
      type: 'string_too_short',
    });
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    data: {
      email,
      password,
      full_name: fullName || email.split('@')[0],
    },
  };
}
