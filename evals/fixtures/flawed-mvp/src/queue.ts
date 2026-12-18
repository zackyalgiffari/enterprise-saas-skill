import amqp from 'amqplib';
let ch: amqp.Channel;
export async function publish(topic: string, msg: unknown) {
  if (!ch) ch = await (await amqp.connect(process.env.AMQP_URL!)).createChannel();
  ch.publish('events', topic, Buffer.from(JSON.stringify(msg)));
}
