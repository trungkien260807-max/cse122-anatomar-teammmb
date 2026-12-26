// Câu hỏi bổ sung theo các bài trong system-atlas.js. Khóa thẻ không phụ thuộc thứ tự ôn.
const questions = {
  aorta: [
    ["Động mạch chủ bắt đầu ở buồng tim nào?", "Tâm thất trái, ngay sau van động mạch chủ."],
    ["Động mạch chủ đi qua cơ hoành ở đâu?", "Qua lỗ động mạch chủ, từ đó tiếp tục thành động mạch chủ bụng."],
  ],
  svc: [
    ["Hai mạch nào hợp thành tĩnh mạch chủ trên?", "Tĩnh mạch cánh tay đầu phải và trái."],
    ["Tĩnh mạch chủ trên đổ vào đâu?", "Tâm nhĩ phải. Mạch này dẫn máu từ đầu, cổ, chi trên và phần lớn thành ngực về tim."],
  ],
  subclavian: [
    ["Động mạch dưới đòn trái thường xuất phát từ đâu?", "Trực tiếp từ cung động mạch chủ. Bên phải thường xuất phát từ thân động mạch cánh tay đầu."],
    ["Khi nào động mạch dưới đòn đổi tên thành động mạch nách?", "Khi đi qua bờ ngoài xương sườn thứ nhất."],
  ],
  "femoral-artery": [
    ["Mạch nào tiếp tục thành động mạch đùi dưới dây chằng bẹn?", "Động mạch chậu ngoài."],
    ["Sau khi qua vòng gân cơ khép, động mạch đùi mang tên gì?", "Động mạch khoeo, nằm ở phía sau khớp gối."],
  ],
  "nasal-cavity": [
    ["Cấu trúc nào chia ổ mũi thành hai bên?", "Vách mũi, gồm các phần xương và sụn."],
    ["Ổ mũi thông với phần nào của hầu qua lỗ mũi sau?", "Phần mũi của hầu, còn gọi là tỵ hầu."],
  ],
  larynx: [
    ["Nếp nào của thanh quản rung khi phát âm?", "Hai nếp thanh âm. Khe giữa hai nếp này là một phần của khe thanh môn."],
    ["Đường dẫn khí nào tiếp nối phía dưới thanh quản?", "Khí quản, bắt đầu ở bờ dưới sụn nhẫn."],
  ],
  trachea: [
    ["Vì sao sụn khí quản thường được mô tả hình chữ C?", "Các vòng sụn hở ở phía sau, nơi thành màng khí quản tiếp giáp thực quản."],
    ["Khí quản chia đôi thành những nhánh nào?", "Phế quản chính phải và trái. Gờ ở chỗ chia đôi được gọi là cựa khí quản."],
  ],
  bronchus: [
    ["Phế quản chính bên nào thường thẳng đứng hơn?", "Bên phải. Phế quản chính phải cũng thường rộng và ngắn hơn bên trái."],
    ["Phế quản chính chia thành bao nhiêu phế quản thùy ở mỗi bên?", "Thông thường bên phải có ba và bên trái có hai, tương ứng với các thùy phổi."],
  ],
  brainstem: [
    ["Kể ba phần của thân não từ dưới lên.", "Hành não, cầu não, trung não."],
    ["Phần nào của thân não tiếp nối tủy sống?", "Hành não, ở vùng lỗ lớn xương chẩm."],
  ],
  "spinal-cord": [
    ["Trên lát cắt ngang tủy sống, chất xám nằm ở đâu?", "Ở giữa, có dạng chữ H hoặc cánh bướm. Chất trắng bao quanh bên ngoài."],
    ["Rễ trước và rễ sau của dây thần kinh sống khác nhau thế nào?", "Rễ trước dẫn các sợi ly tâm, gồm sợi vận động. Rễ sau dẫn các sợi cảm giác hướng tâm."],
  ],
  "median-nerve": [
    ["Thần kinh giữa đi qua ống nào để vào bàn tay?", "Ống cổ tay, phía sâu dây chằng ngang cổ tay."],
    ["Thần kinh giữa thường chi phối cảm giác những ngón nào ở mặt gan tay?", "Ngón cái, ngón trỏ, ngón giữa và nửa ngoài ngón nhẫn."],
  ],
  "sciatic-nerve": [
    ["Thần kinh ngồi đi ở mặt nào của đùi?", "Mặt sau đùi, sâu dưới nhóm cơ phía sau đùi trên phần lớn đường đi."],
    ["Hai nhánh tận của thần kinh ngồi là gì?", "Thần kinh chày và thần kinh mác chung. Mức chia nhánh có thể thay đổi."],
  ],
  mouth: [
    ["Cung răng chia ổ miệng thành hai phần nào?", "Tiền đình miệng ở phía ngoài và ổ miệng chính thức ở phía trong."],
    ["Cấu trúc nào tạo trần ổ miệng?", "Khẩu cái cứng ở trước và khẩu cái mềm ở sau."],
  ],
  esophagus: [
    ["Ở cổ, thực quản nằm phía nào của khí quản?", "Phía sau khí quản, trước cột sống cổ."],
    ["Thực quản đi qua cơ hoành rồi tới vùng nào của dạ dày?", "Qua lỗ thực quản rồi tới tâm vị."],
  ],
  gallbladder: [
    ["Ba phần chính của túi mật là gì?", "Đáy, thân và cổ. Cổ túi mật tiếp nối với ống túi mật."],
    ["Ống túi mật hợp với ống nào để tạo ống mật chủ?", "Ống gan chung."],
  ],
  pancreas: [
    ["Đoạn ruột nào ôm lấy đầu tụy?", "Tá tràng tạo một khung hình chữ C quanh đầu tụy."],
    ["Đuôi tụy hướng về cơ quan nào?", "Hướng sang trái, về phía rốn lách."],
  ],
  "small-intestine": [
    ["Ba phần của ruột non theo chiều thức ăn đi qua là gì?", "Tá tràng, hỗng tràng, hồi tràng."],
    ["Hồi tràng thông với phần nào của ruột già?", "Manh tràng, qua lỗ hồi manh tràng."],
  ],
  "large-intestine": [
    ["Kể bốn đoạn kết tràng theo thứ tự từ manh tràng.", "Kết tràng lên, ngang, xuống và sigma."],
    ["Ruột thừa thường xuất phát từ đâu?", "Từ manh tràng, gần nơi ba dải cơ dọc của kết tràng hội tụ."],
  ],
  skull: [
    ["Hai phần chính của bộ xương sọ là gì?", "Sọ não bao quanh não và sọ mặt tạo khung xương của mặt."],
    ["Lỗ lớn ở nền sọ thuộc xương nào?", "Xương chẩm. Đây là vùng chuyển tiếp giữa hành não và tủy sống."],
  ],
  clavicle: [
    ["Đầu trong xương đòn khớp với xương nào?", "Với cán xương ức tại khớp ức đòn."],
    ["Đầu ngoài xương đòn khớp với mỏm nào?", "Mỏm cùng vai của xương vai, tạo khớp cùng đòn."],
  ],
  humerus: [
    ["Chỏm xương cánh tay khớp với diện nào của xương vai?", "Ổ chảo, tạo khớp vai."],
    ["Ròng rọc và chỏm con xương cánh tay khớp với những xương nào?", "Ròng rọc khớp với xương trụ, chỏm con khớp với xương quay."],
  ],
  spine: [
    ["Kể năm vùng của cột sống từ trên xuống.", "Cổ, ngực, thắt lưng, cùng, cụt."],
    ["Ống sống được hình thành như thế nào?", "Các lỗ đốt sống chồng lên nhau tạo nên ống sống chứa tủy sống và các thành phần liên quan."],
  ],
  femur: [
    ["Chỏm xương đùi khớp với phần nào của xương chậu?", "Ổ cối, tạo khớp háng."],
    ["Hai lồi cầu xương đùi tiếp khớp với xương nào ở cẳng chân?", "Xương chày. Xương mác không trực tiếp khớp với xương đùi."],
  ],
  patella: [
    ["Xương bánh chè thuộc loại xương nào?", "Xương vừng, nằm trong gân cơ tứ đầu đùi."],
    ["Mặt sau xương bánh chè tiếp khớp với đâu?", "Với diện bánh chè ở đầu dưới xương đùi."],
  ],
  tibia: [
    ["Ở cẳng chân, xương chày nằm phía nào so với xương mác?", "Phía trong, về phía ngón chân cái."],
    ["Xương chày tạo mắt cá nào?", "Mắt cá trong. Mắt cá ngoài thuộc đầu dưới xương mác."],
  ],
};

export function studyCards(apiCards, organs) {
  const cards = [];
  for (const organ of organs) {
    if (organ.status === "archived") continue;
    const saved = apiCards.filter(c => c.organId === organ.id && c.systemId === organ.systemId);
    cards.push(...saved);
    const key = organ.id.replace(/^org-/, "");
    const extra = questions[key];
    if (!extra && key !== "stomach" && key !== "liver") continue;
    const prompts = [
      ["Thuật ngữ", "Tên Latin của " + organ.name + " là gì?", organ.latinName],
      ["Vị trí", organ.name + " nằm ở vùng nào?", organ.region],
    ];
    if (key !== "liver") prompts.push(["Đặc điểm", "Mô tả đặc điểm hoặc vai trò của " + organ.name + ".", organ.function]);
    for (const [front, back] of extra ?? []) prompts.push(["Giải phẫu", front, back]);
    prompts.forEach(([topic, front, back], i) => {
      const id = "atlas-" + organ.id + "-" + (i + 1);
      if (!saved.some(c => c.id === id)) cards.push({ id, organId: organ.id, systemId: organ.systemId, topic, front, back });
    });
  }
  return cards;
}

export function progressByOrgan(cards, markers) {
  const byCard = new Map(markers.filter(m => m.flashcardId).map(m => [m.flashcardId, m.status]));
  const result = new Map();
  for (const card of cards) {
    const p = result.get(card.organId) ?? { known: 0, total: 0, review: 0 };
    p.total++;
    const status = byCard.get(card.id);
    if (status === "memorized") p.known++;
    if (status === "review") p.review++;
    result.set(card.organId, p);
  }
  return result;
}
