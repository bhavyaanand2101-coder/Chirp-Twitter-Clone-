import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo, server, app, connectDB, mongoose, User, Post, Follow, Reply, request;
const userBody={name:'Campus Tester',username:'campus_tester',email:'campus@example.edu',password:'Campus!2026',confirmPassword:'Campus!2026'};

beforeAll(async()=>{
  process.env.NODE_ENV='test';
  process.env.JWT_ACCESS_SECRET='test_access_key_0123456789_abcdef';
  process.env.JWT_REFRESH_SECRET='test_refresh_key_0123456789_abcdef';
  mongo=await MongoMemoryServer.create(process.env.MONGOD_PATH?{binary:{systemBinary:process.env.MONGOD_PATH}}:{});
  process.env.MONGODB_URI=mongo.getUri();
  process.env.CLIENT_URL='http://localhost:5173';
  const appModule=await import('../src/app.js');
  const dbModule=await import('../src/config/db.js');
  const userModule=await import('../src/models/User.js');
  const postModule=await import('../src/models/Post.js');
  const followModule=await import('../src/models/Follow.js');
  const replyModule=await import('../src/models/Reply.js');
  const supertestModule=await import('supertest');
  const mongooseModule=await import('mongoose');
  app=appModule.default;connectDB=dbModule.connectDB;User=userModule.default;Post=postModule.default;Follow=followModule.default;Reply=replyModule.default;mongoose=mongooseModule.default;request=supertestModule.default;
  await connectDB();await Promise.all([User.init(),Post.init(),Follow.init(),Reply.init()]);server=app.listen(0);
}, 30000);

afterAll(async()=>{
  if(server) await new Promise(resolve=>server.close(resolve));
  if(mongoose) await mongoose.disconnect();
  if(mongo) await mongo.stop();
});

test('registration, protected posting, likes, feed, hashtag discovery, and ownership checks',async()=>{
  const [userIndexes,postIndexes,followIndexes,replyIndexes]=await Promise.all([User.collection.indexes(),Post.collection.indexes(),Follow.collection.indexes(),Reply.collection.indexes()]);
  expect(userIndexes.some(i=>i.name==='email_1'&&i.unique)).toBe(true);
  expect(postIndexes.some(i=>i.name==='author_1_createdAt_-1')).toBe(true);
  expect(postIndexes.some(i=>i.name==='hashtags_1_createdAt_-1')).toBe(true);
  expect(followIndexes.some(i=>i.name==='follower_1_following_1'&&i.unique)).toBe(true);
  expect(replyIndexes.some(i=>i.name==='post_1_createdAt_1')).toBe(true);
  const agent=request.agent(server);
  const registered=await agent.post('/api/v1/auth/register').send(userBody).expect(201);
  const token=registered.body.data.accessToken;
  expect(registered.body.data.user).not.toHaveProperty('password');
  expect(registered.headers['set-cookie'].some(cookie=>cookie.includes('HttpOnly'))).toBe(true);
  await agent.post('/api/v1/auth/register').send({...userBody,username:'admin_claim',email:'claim@example.edu',role:'admin'}).expect(422);
  await request(server).get('/api/v1/auth/me').expect(401);

  const postResponse=await agent.post('/api/v1/posts').set('Authorization',`Bearer ${token}`).send({content:'Campus testing #campus #chirp'}).expect(201);
  const postId=postResponse.body.data.post._id;
  await agent.get('/api/v1/feed').set('Authorization',`Bearer ${token}`).expect(200).expect(({body})=>expect(body.data.posts.some(p=>p._id===postId)).toBe(true));
  const like1=await agent.post(`/api/v1/posts/${postId}/like`).set('Authorization',`Bearer ${token}`).expect(200);
  const like2=await agent.post(`/api/v1/posts/${postId}/like`).set('Authorization',`Bearer ${token}`).expect(200);
  expect(like1.body.data.likeCount).toBe(1);expect(like2.body.data.likeCount).toBe(1);
  await request(server).get('/api/v1/hashtags/trending').expect(200).expect(({body})=>expect(body.data.hashtags.map(t=>t.tag)).toContain('campus'));

  const second=await request.agent(server).post('/api/v1/auth/register').send({...userBody,username:'second_student',email:'second@example.edu'}).expect(201);
  await request(server).patch(`/api/v1/posts/${postId}`).set('Authorization',`Bearer ${second.body.data.accessToken}`).send({content:'I do not own this'}).expect(404);
  await agent.post(`/api/v1/posts/${postId}/replies`).set('Authorization',`Bearer ${token}`).send({content:'Verified reply'}).expect(201);
  await agent.post('/api/v1/auth/refresh').expect(200);
  await agent.post('/api/v1/auth/logout').expect(204);
  await agent.post('/api/v1/auth/refresh').expect(401);
});
