/**
 * LingBase API - Swagger Schema Definitions
 * 
 * 此文件定义了 API 的 OpenAPI/Swagger schema，用于自动生成 API 文档
 */

// 认证相关 Schema
export const AuthSchemas = {
  // 登录请求
  LoginRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: {
        type: 'string',
        format: 'email',
        description: '用户邮箱'
      },
      password: {
        type: 'string',
        minLength: 6,
        description: '用户密码'
      }
    }
  },

  // 登录响应
  LoginResponse: {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        properties: {
          user: { $ref: '#/components/schemas/AuthUser' },
          session: { $ref: '#/components/schemas/AuthSession' }
        }
      }
    }
  },

  // 注册请求
  RegisterRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 6 },
      name: { type: 'string' }
    }
  },

  // 认证用户
  AuthUser: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      email: { type: 'string', format: 'email' },
      name: { type: 'string' },
      projectId: { type: 'string', format: 'uuid' },
      role: { type: 'string', enum: ['owner', 'admin', 'member'] },
      createdAt: { type: 'string', format: 'date-time' }
    }
  },

  // 认证会话
  AuthSession: {
    type: 'object',
    properties: {
      accessToken: { type: 'string' },
      refreshToken: { type: 'string' },
      expiresAt: { type: 'string', format: 'date-time' }
    }
  }
};

// 数据库相关 Schema
export const DatabaseSchemas = {
  // 表列表响应
  TableListResponse: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: { $ref: '#/components/schemas/AppTable' }
      }
    }
  },

  // 应用表
  AppTable: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      projectId: { type: 'string', format: 'uuid' },
      tableName: { type: 'string' },
      columns: {
        type: 'array',
        items: { $ref: '#/components/schemas/TableColumn' }
      },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' }
    }
  },

  // 表列定义
  TableColumn: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      type: { type: 'string', enum: ['text', 'integer', 'boolean', 'timestamp', 'json'] },
      nullable: { type: 'boolean' },
      unique: { type: 'boolean' },
      defaultValue: { type: 'string' }
    }
  },

  // 创建表请求
  CreateTableRequest: {
    type: 'object',
    required: ['tableName', 'columns'],
    properties: {
      tableName: { type: 'string', pattern: '^[a-z_][a-z0-9_]*$' },
      columns: {
        type: 'array',
        items: { $ref: '#/components/schemas/TableColumn' }
      }
    }
  }
};

// 存储相关 Schema
export const StorageSchemas = {
  // 上传文件响应
  UploadResponse: {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        properties: {
          url: { type: 'string', format: 'uri' },
          key: { type: 'string' },
          bucket: { type: 'string' }
        }
      }
    }
  },

  // 下载文件响应
  DownloadResponse: {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        properties: {
          signedUrl: { type: 'string', format: 'uri' },
          expiresAt: { type: 'string', format: 'date-time' }
        }
      }
    }
  },

  // 文件列表项
  StorageObject: {
    type: 'object',
    properties: {
      key: { type: 'string' },
      size: { type: 'integer' },
      lastModified: { type: 'string', format: 'date-time' },
      etag: { type: 'string' }
    }
  }
};

// 项目相关 Schema
export const ProjectSchemas = {
  // 项目列表响应
  ProjectListResponse: {
    type: 'object',
    properties: {
      data: {
        type: 'array',
        items: { $ref: '#/components/schemas/Project' }
      }
    }
  },

  // 项目
  Project: {
    type: 'object',
    properties: {
      id: { type: 'string', format: 'uuid' },
      name: { type: 'string' },
      slug: { type: 'string' },
      ownerId: { type: 'string', format: 'uuid' },
      status: { type: 'string', enum: ['active', 'suspended', 'deleted'] },
      plan: { type: 'string', enum: ['free', 'pro', 'enterprise'] },
      createdAt: { type: 'string', format: 'date-time' }
    }
  },

  // 创建项目请求
  CreateProjectRequest: {
    type: 'object',
    required: ['name'],
    properties: {
      name: { type: 'string', minLength: 1, maxLength: 100 },
      slug: { type: 'string', pattern: '^[a-z0-9-]+$' }
    }
  }
};

// 错误响应 Schema
export const ErrorSchemas = {
  // 通用错误
  ErrorResponse: {
    type: 'object',
    properties: {
      error: { type: 'string' },
      code: { type: 'string' },
      details: { type: 'object' }
    }
  }
};
