// Bài và trang in mở đầu theo mục lục Giải phẫu người, ĐH Y Hà Nội, tr. 5–6.
// Tọa độ minh họa trên ảnh nhìn trước 300 × 400. Hai cột ngoài dành cho nút chọn.
const lessons = {
  9: 97, 11: 113, 12: 133, 13: 142, 16: 172, 17: 178, 18: 187,
  19: 198, 20: 210, 21: 222, 23: 244, 24: 253, 25: 262,
  30: 313, 31: 322, 32: 327, 35: 355, 39: 388, 40: 401, 41: 413, 42: 426,
};

export const textbook = "https://vnras.com/wp-content/uploads/2018/04/Gi%E1%BA%A3i-Ph%E1%BA%ABu-Ng%C6%B0%E1%BB%9Di-%C4%90%E1%BA%A1i-H%E1%BB%8Dc-Y-H%C3%A0-N%E1%BB%99i.pdf";

// Mã, bài, điểm giải phẫu (x,y), độ cao nút ở lề, tên, tên Latin, vùng, mô tả.
// Các dòng chỉ có tọa độ dùng nội dung sẵn có từ API.
const atlas = {
  circulatory: [
    ["heart", 20, 157, 103, 114],
    ["aorta", 19, 154, 79, 70, "Động mạch chủ", "Aorta", "Ngực và bụng", "Từ tâm thất trái, động mạch chủ đi lên, uốn thành cung rồi đi xuống qua ngực và bụng. Các nhánh của nó cấp máu cho đại tuần hoàn."],
    ["svc", 19, 144, 84, 90, "Tĩnh mạch chủ trên", "Vena cava superior", "Trung thất", "Nhận máu từ hai tĩnh mạch cánh tay đầu và đổ vào tâm nhĩ phải. Điểm đánh dấu nằm bên phải cơ thể."],
    ["subclavian", 9, 130, 68, 50, "Động mạch dưới đòn", "Arteria subclavia", "Gốc cổ", "Đi dưới xương đòn về phía chi trên. Qua bờ ngoài xương sườn thứ nhất, mạch tiếp tục thành động mạch nách."],
    ["femoral-artery", 11, 130, 218, 220, "Động mạch đùi", "Arteria femoralis", "Mặt trước đùi", "Tiếp nối động mạch chậu ngoài dưới dây chằng bẹn, đi qua tam giác đùi và ống cơ khép để tới vùng khoeo."],
  ],
  respiratory: [
    ["lungs", 18, 133, 94, 110],
    ["nasal-cavity", 16, 150, 35, 26, "Ổ mũi", "Cavitas nasi", "Phần giữa mặt", "Vách mũi chia ổ mũi thành hai bên. Không khí qua các ngách mũi được làm ấm và làm ẩm trước khi tới hầu."],
    ["larynx", 17, 151, 55, 61, "Thanh quản", "Larynx", "Phía trước cổ", "Nối hầu với khí quản, chứa các nếp thanh âm và tham gia bảo vệ đường thở khi nuốt."],
    ["trachea", 17, 149, 68, 65, "Khí quản", "Trachea", "Cổ và trung thất trên", "Ống dẫn khí có các vòng sụn hở phía sau. Đầu dưới chia thành hai phế quản chính."],
    ["bronchus", 18, 159, 86, 99, "Phế quản chính", "Bronchus principalis", "Rốn phổi", "Hai phế quản chính dẫn khí từ khí quản tới hai phổi. Nhánh phải thường ngắn, rộng và dốc hơn nhánh trái."],
  ],
  nervous: [
    ["brain", 35, 150, 13, 20],
    ["brainstem", 32, 149, 34, 32, "Thân não", "Truncus encephali", "Nền sọ, phía sâu", "Gồm trung não, cầu não và hành não. Các đường dẫn truyền qua thân não nối tủy sống với những phần cao hơn của não."],
    ["spinal-cord", 31, 150, 108, 114, "Tủy sống", "Medulla spinalis", "Trong ống sống", "Tiếp nối hành não, tủy sống dẫn truyền tín hiệu giữa não và cơ thể, đồng thời là trung tâm của nhiều phản xạ."],
    ["median-nerve", 12, 84, 160, 161, "Thần kinh giữa", "Nervus medianus", "Cẳng tay và bàn tay", "Đi ở mặt trước cẳng tay rồi qua ống cổ tay. Chi phối nhiều cơ gấp và cảm giác phần gan tay phía ngón cái."],
    ["sciatic-nerve", 13, 174, 235, 239, "Thần kinh ngồi", "Nervus ischiadicus", "Mặt sau đùi", "Từ vùng mông, dây thần kinh đi xuống phía sau đùi và thường chia thành thần kinh chày và thần kinh mác chung."],
  ],
  digestive: [
    ["stomach", 23, 163, 130, 119],
    ["liver", 24, 135, 123, 106],
    ["mouth", 21, 150, 42, 34, "Ổ miệng", "Cavitas oris", "Phần dưới mặt", "Răng nghiền thức ăn, lưỡi trộn thức ăn với nước bọt và đẩy viên thức ăn về phía hầu khi nuốt."],
    ["esophagus", 21, 148, 82, 69, "Thực quản", "Oesophagus", "Cổ, ngực và bụng", "Ống cơ nối hầu với dạ dày. Thực quản đi sau khí quản, xuyên qua cơ hoành rồi tới tâm vị."],
    ["gallbladder", 24, 138, 135, 142, "Túi mật", "Vesica biliaris", "Mặt dưới gan", "Nằm trong hố túi mật ở mặt tạng của gan. Túi mật dự trữ và cô đặc mật trước khi mật được đưa tới tá tràng."],
    ["pancreas", 23, 154, 141, 155, "Tụy", "Pancreas", "Sau dạ dày", "Đầu tụy nằm trong khung tá tràng, đuôi hướng về lách. Tụy tiết dịch tiêu hóa và các hormon điều hòa đường huyết."],
    ["small-intestine", 23, 146, 163, 181, "Ruột non", "Intestinum tenue", "Ổ bụng", "Gồm tá tràng, hỗng tràng và hồi tràng. Đây là nơi diễn ra phần lớn quá trình tiêu hóa và hấp thu chất dinh dưỡng."],
    ["large-intestine", 25, 174, 165, 193, "Ruột già", "Intestinum crassum", "Ổ bụng và chậu hông", "Các đoạn kết tràng tạo thành khung quanh các quai ruột non. Ruột già hấp thu nước, điện giải và tham gia tạo phân."],
  ],
  skeletal: [
    ["ribcage", 40, 183, 101, 107],
    ["skull", 39, 138, 15, 21, "Xương sọ", "Cranium", "Đầu", "Các xương sọ não tạo hộp bảo vệ não. Các xương sọ mặt tạo khung mặt và góp phần tạo ổ mắt, ổ mũi và ổ miệng."],
    ["clavicle", 41, 129, 67, 62, "Xương đòn", "Clavicula", "Đai vai", "Xương cong hình chữ S nối cán xương ức với mỏm cùng vai, giúp giữ vai cách xa lồng ngực."],
    ["humerus", 41, 204, 110, 145, "Xương cánh tay", "Humerus", "Cánh tay", "Đầu trên khớp với ổ chảo xương vai. Đầu dưới khớp với xương trụ và xương quay tại khuỷu."],
    ["spine", 40, 150, 153, 188, "Cột sống", "Columna vertebralis", "Trục thân mình", "Các đốt sống xếp nối tiếp, tạo thành trục nâng đỡ thân mình. Các lỗ đốt sống hợp thành ống sống bảo vệ tủy sống."],
    ["femur", 42, 124, 233, 236, "Xương đùi", "Femur", "Đùi", "Chỏm xương đùi khớp với ổ cối của xương chậu. Đầu dưới tham gia khớp gối cùng xương chày và xương bánh chè."],
    ["patella", 42, 175, 270, 272, "Xương bánh chè", "Patella", "Mặt trước gối", "Xương vừng trong gân cơ tứ đầu đùi, khớp với xương đùi và giúp tăng hiệu quả của động tác duỗi gối."],
    ["tibia", 42, 128, 316, 317, "Xương chày", "Tibia", "Phía trong cẳng chân", "Xương chịu lực chính ở cẳng chân. Đầu trên tham gia khớp gối, đầu dưới tạo mắt cá trong."],
  ],
};

export function buildStudyOrgans(organs) {
  const result = [...organs];
  for (const [system, rows] of Object.entries(atlas)) {
    const systemId = "sys-" + system;
    for (const [key, lesson, x, y, calloutY, name, latinName, region, description] of rows) {
      const id = "org-" + key;
      const index = result.findIndex(o => o.id === id ||
        (name && o.systemId === systemId && (o.name === name || o.latinName === latinName)));
      const entry = result[index] ?? { id, systemId, name, latinName, region, function: description };
      if (entry.systemId !== systemId || !entry.name) continue;
      const item = { ...entry, position: { x, y }, calloutY, lesson, page: lessons[lesson] };
      if (index === -1) result.push(item);
      else result[index] = item;
    }
  }
  return result;
}
