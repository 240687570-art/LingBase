# @lingbase/react

LingBase React Hooks SDK - 为 React 应用提供 LingBase 平台的完整集成。

## 安装

```bash
npm install @lingbase/react
# 或
yarn add @lingbase/react
# 或
pnpm add @lingbase/react
```

## 快速开始

### 1. 配置 Provider

在应用根组件中配置 `LingBaseProvider`：

```tsx
import { LingBaseProvider } from '@lingbase/react';

function App() {
  return (
    <LingBaseProvider
      baseUrl="https://api.basevora.com"
      apiKey="your-api-key"
      platformToken="your-platform-token"
      projectId="your-project-id"
    >
      <YourApp />
    </LingBaseProvider>
  );
}
```

### 2. 使用认证 Hooks

```tsx
import { useAuth } from '@lingbase/react';

function LoginPage() {
  const { signIn, signUp, isLoading, error } = useAuth();
  
  const handleLogin = async () => {
    try {
      await signIn({
        email: 'user@example.com',
        password: 'password123'
      });
    } catch (err) {
      console.error('Login failed:', err);
    }
  };
  
  return (
    <div>
      <h1>Login</h1>
      <button onClick={handleLogin} disabled={isLoading}>
        {isLoading ? 'Loading...' : 'Login'}
      </button>
      {error && <p style={{ color: 'red' }}>{error.message}</p>}
    </div>
  );
}
```

### 3. 使用数据库 Hooks

```tsx
import { useDatabase } from '@lingbase/react';

function TodoList() {
  const db = useDatabase();
  const [todos, setTodos] = useState([]);
  
  useEffect(() => {
    loadTodos();
  }, []);
  
  const loadTodos = async () => {
    const data = await db.from('todos').select({
      orderBy: 'created_at',
      limit: 20
    });
    setTodos(data);
  };
  
  const addTodo = async (title: string) => {
    await db.from('todos').insert({
      title,
      completed: false,
      created_at: new Date().toISOString()
    });
    loadTodos();
  };
  
  return (
    <div>
      <h1>Todos</h1>
      <button onClick={() => addTodo('New Todo')}>Add Todo</button>
      <ul>
        {todos.map(todo => (
          <li key={todo.id}>{todo.title}</li>
        ))}
      </ul>
    </div>
  );
}
```

### 4. 使用存储 Hooks

```tsx
import { useStorage } from '@lingbase/react';

function FileUploader() {
  const storage = useStorage();
  
  const uploadFile = async (file: File) => {
    // 创建上传 URL
    const { url, expiresInSeconds } = await storage.createUploadUrl({
      bucketName: 'uploads',
      path: `files/${Date.now()}-${file.name}`,
      contentType: file.type
    });
    
    // 上传文件
    await fetch(url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': file.type }
    });
    
    // 确认上传
    await storage.confirmUpload({
      bucketName: 'uploads',
      path: `files/${Date.now()}-${file.name}`,
      contentType: file.type
    });
  };
  
  return (
    <input
      type="file"
      onChange={(e) => e.target.files?.[0] && uploadFile(e.target.files[0])}
    />
  );
}
```

## API 文档

### LingBaseProvider

| Props | 类型 | 必填 | 说明 |
|-------|------|------|------|
| baseUrl | string | ✅ | API 基础 URL |
| apiKey | string | ❌ | 项目 API Key |
| controlPlaneToken | string | ❌ | 控制平面令牌 |
| platformToken | string | ❌ | 平台账户令牌 |
| projectId | string | ❌ | 默认项目 ID |
| children | ReactNode | ✅ | 子组件 |

### useAuth

**返回值**：`UseAuthResult`

| 属性 | 类型 | 说明 |
|------|------|------|
| platformAccount | PlatformAccount \| null | 平台账户信息 |
| platformSession | PlatformSession \| null | 平台会话 |
| isPlatformAuthenticated | boolean | 是否已平台认证 |
| authUser | AuthUser \| null | 项目用户信息 |
| authSession | AuthSession \| null | 项目会话 |
| isAuthenticated | boolean | 是否已项目认证 |
| isLoading | boolean | 加载状态 |
| error | Error \| null | 错误信息 |

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| signUpPlatform | { email, password, name? } | Promise<void> | 平台账户注册 |
| signInPlatform | { email, password } | Promise<void> | 平台账户登录 |
| signOutPlatform | - | Promise<void> | 平台账户登出 |
| signUp | { email, password } | Promise<void> | 项目用户注册 |
| signIn | { email, password } | Promise<void> | 项目用户登录 |
| signOut | - | Promise<void> | 项目用户登出 |
| refreshSession | - | Promise<void> | 刷新会话 |
| requestPasswordReset | email | Promise<void> | 请求密码重置 |
| confirmPasswordReset | resetToken, password | Promise<void> | 确认密码重置 |
| requestEmailVerification | email | Promise<void> | 请求邮箱验证 |
| confirmEmailVerification | verificationToken | Promise<void> | 确认邮箱验证 |
| clearError | - | void | 清除错误 |

### useDatabase

**参数**：`projectId?: string`

**返回值**：`UseDatabaseResult`

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| listTables | - | Promise<Table[]> | 列出所有表 |
| createTable | { name, columns } | Promise<Table> | 创建表 |
| from | tableName | QueryBuilder | 创建查询器 |

**QueryBuilder 方法**：

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| select | options? | Promise<any[]> | 查询数据 |
| insert | values | Promise<unknown> | 插入数据 |
| update | rowId, values | Promise<unknown> | 更新数据 |
| delete | rowId | Promise<void> | 删除数据 |

### useStorage

**参数**：`projectId?: string`

**返回值**：`UseStorageResult`

| 方法 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| listBuckets | - | Promise<Bucket[]> | 列出所有 Bucket |
| createBucket | { name, isPublic? } | Promise<Bucket> | 创建 Bucket |
| deleteBucket | bucketName | Promise<void> | 删除 Bucket |
| listObjects | bucketName | Promise<Object[]> | 列出所有对象 |
| createUploadUrl | { bucketName, path, contentType? } | Promise<UploadUrl> | 创建上传 URL |
| createDownloadUrl | { bucketName, path } | Promise<DownloadUrl> | 创建下载 URL |
| confirmUpload | { bucketName, path, contentType? } | Promise<Object> | 确认上传 |
| deleteObject | bucketName, path | Promise<void> | 删除对象 |

## 示例项目

查看完整的示例项目：[examples/react-demo](../examples/react-demo)

## 开发

```bash
# 安装依赖
npm install

# 构建
npm run build

# 开发模式（监听变化）
npm run dev

# 类型检查
npm run typecheck
```

## License

MIT
