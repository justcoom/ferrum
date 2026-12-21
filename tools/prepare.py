"""Run from repo root after placing model_int8.onnx and tokenizer.json in .ai as tiny.onnx and tiny.json."""
import json, onnx, numpy as np, onnxruntime as ort
from tokenizers import Tokenizer
from pathlib import Path
src='.ai/tiny.onnx'
onnx.utils.extract_model(src,'public/ai/vision.onnx',['pixel_values'],['image_embeds'])
onnx.utils.extract_model(src,'.ai/words.onnx',['input_ids','attention_mask'],['text_embeds'])
tok=Tokenizer.from_file('.ai/tiny.json')
tok.enable_padding()
items=json.loads(Path('foods.json').read_text())
names=[x[1] for x in items]+['empty plate','person','indoor room','electronic device','animal','landscape','illustration','text document']
model=ort.InferenceSession('.ai/words.onnx',providers=['CPUExecutionProvider'])
def encode(template):
 batch=tok.encode_batch([template.format(x) for x in names])
 return model.run(None,dict(input_ids=np.array([x.ids for x in batch]),attention_mask=np.array([x.attention_mask for x in batch])))[0]
v=sum(encode(t) for t in ['a photo of {}','a close up photo of {}','{}'])
v/=np.linalg.norm(v,axis=1,keepdims=True)
v.astype('<f4').tofile('public/ai/labels.bin')
# Browser WASM lacks ConvInteger. Keep original scales, center operands in float.
path='public/ai/vision.onnx'
model=onnx.load(path)
nodes=[]
for node in model.graph.node:
 if node.op_type=='ConvInteger':
  for i,x in enumerate(node.input):
   nodes.append(onnx.helper.make_node('Cast',[x],[f'float{i}'],to=1))
  for i in range(2):
   nodes.append(onnx.helper.make_node('Sub',[f'float{i}',f'float{i+2}'],[f'center{i}']))
  node.op_type='Conv'
  node.input[:]=['center0','center1']
 nodes.append(node)
del model.graph.node[:]
model.graph.node.extend(nodes)
del model.graph.value_info[:]
onnx.checker.check_model(model)
onnx.save(model,path)
