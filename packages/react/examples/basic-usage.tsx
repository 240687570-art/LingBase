import React from 'react';
import { LingBaseProvider, useAuth, useDatabase, useStorage } from '@lingbase/react';
import { LingBaseClient } from '@lingbase/sdk-js';

// 创建客户端实例
const client = new LingBaseClient({
  apiUrl: import.meta.env.VITE_LINGBASE_API_URL || 'http://localhost:3001',
  platformToken: import.meta.env.VITE_LINGBASE_PLATFORM_TOKEN,
});

// 示例组件：用户认证
function AuthExample() {
  const {
    authUser,
    authSession,
    isAuthenticated,
    signIn,
    signUp,
    signOut
  } = useAuth('your-project-id');

  const handleSignIn = async () => {
    try {
      const result = await signIn({
        email: 'user@example.com',
        password: 'password123'
      });
      console.log('登录成功:', result);
    } catch (error) {
      console.error('登录失败:', error);
    }
  };

  if (!isAuthenticated) {
    return (
      <div>
        <h2>请登录</h2>
        <button onClick={handleSignIn}>登录</button>
        <button onClick={() => signUp({ email: 'new@example.com', password: 'pass123' })}>
          注册
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2>欢迎, {authUser?.email}</h2>
      <button onClick={signOut}>退出登录</button>
    </div>
  );
}

// 示例组件：数据库操作
function DatabaseExample() {
  const db = useDatabase('your-project-id');

  const loadUsers = async () => {
    const users = await db.from('users').select({
      where: { status: 'active' },
      limit: 10
    });
    console.log('用户列表:', users);
  };

  const createUser = async () => {
    await db.from('users').insert({
      name: '张三',
      email: 'zhangsan@example.com',
      age: 25
    });
  };

  return (
    <div>
      <h2>数据库示例</h2>
      <button onClick={loadUsers}>加载用户</button>
      <button onClick={createUser}>创建用户</button>
    </div>
  );
}

// 示例组件：文件存储
function StorageExample() {
  const storage = useStorage('your-project-id');

  const uploadFile = async (file: File) => {
    try {
      const url = await storage.upload(file, `uploads/${file.name}`);
      console.log('上传成功:', url);
    } catch (error) {
      console.error('上传失败:', error);
    }
  };

  return (
    <div>
      <h2>文件存储示例</h2>
      <input
        type="file"
        onChange={(e) => e.target.files?.[0] && uploadFile(e.target.files[0])}
      />
    </div>
  );
}

// 主应用组件
function App() {
  return (
    <LingBaseProvider client={client} projectId="your-project-id">
      <div>
        <h1>LingBase React SDK 示例</h1>
        <AuthExample />
        <DatabaseExample />
        <StorageExample />
      </div>
    </LingBaseProvider>
  );
}

export default App;
